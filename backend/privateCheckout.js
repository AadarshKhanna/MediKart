const express = require('express');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {randomUUID,randomBytes,createCipheriv,createDecipheriv,createHmac,timingSafeEqual} = require('node:crypto');
const {spawn} = require('node:child_process');

module.exports = function privateCheckout({protect,sameOrigin}) {
  const router = express.Router();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'medikart-private-rx-'));
  const key = randomBytes(32);
  const records = new Map();
  const pending = new Map();
  const completed = new Map();
  const max = 5*1024*1024;
  const ttl = 24*60*60*1000;
  let used = 0;
  let busy = false;
  const accepted = new Set(['application/pdf','image/png','image/jpeg','image/webp']);
  const read = express.raw({type:()=>true,limit:max,inflate:false});
  const json = express.json({limit:'32kb'});
  const keyId = process.env.RAZORPAY_KEY_ID || '';
  const keySecret = process.env.RAZORPAY_KEY_SECRET || '';
  const paymentConfigured = /^rzp_test_[A-Za-z0-9]+$/.test(keyId) && keySecret.length >= 8;
  const privateHeaders = (req,res,next) => {res.set('Cache-Control','no-store');res.set('X-Content-Type-Options','nosniff');next();};
  router.use(privateHeaders);
  const summary = rec => ({id:rec.id,type:rec.type,size:rec.size,submittedAt:rec.submittedAt,status:rec.status});
  const deleteRecord = rec => {
    try {fs.unlinkSync(path.join(dir,rec.id));} catch {}
    used-=rec.size;records.delete(rec.id);
  };
  const expire = () => {
    const now=Date.now();
    for (const rec of records.values())if(now-rec.created>ttl)deleteRecord(rec);
    for (const [id,p] of pending)if(now-p.created>ttl)pending.delete(id);
    for (const [id,p] of completed)if(now-p.created>ttl)completed.delete(id);
  };
  setInterval(expire,60000).unref();
  const owned = (req,id) => {expire(); const rec=records.get(id); return rec && rec.owner===req.user.email ? rec : null;};
  const validateImage = (bytes,type) => new Promise(resolve=>{
    const script=path.join(__dirname,'app','model','validate_upload.py');
    const python=process.env.PREDICT_PYTHON || path.join(__dirname,'.python-runtime',process.platform==='win32'?'Scripts/python.exe':'bin/python');
    const child=spawn(python,[script,type],{stdio:['pipe','ignore','ignore'],windowsHide:true});
    const timer=setTimeout(()=>{child.kill('SIGKILL');resolve(false);},10000);
    child.stdin.on('error',()=>{});
    child.on('error',()=>{clearTimeout(timer);resolve(false);});
    child.on('close',code=>{clearTimeout(timer);resolve(code===0);});
    child.stdin.end(bytes);
  });
  const validate = async(bytes,type) => {
    if(type==='application/pdf'){
      if(bytes.length<100||!/^%PDF-(1\.[0-7]|2\.0)/.test(bytes.subarray(0,10).toString('ascii')))return false;
      const match=bytes.subarray(Math.max(0,bytes.length-1024)).toString('latin1').match(/startxref\s+(\d+)\s+%%EOF\s*$/);
      if(!match)return false;
      const offset=Number(match[1]);if(!Number.isSafeInteger(offset)||offset<0||offset>=bytes.length)return false;
      return /^(xref\b|\d+\s+\d+\s+obj\b)/.test(bytes.subarray(offset,offset+50).toString('ascii'));
    }
    return validateImage(bytes,type);
  };
  router.get('/payment-config',(req,res)=>res.json({testMode:true,available:paymentConfigured}));
  router.get('/prescriptions',protect,(req,res)=>{expire();res.json([...records.values()].filter(r=>r.owner===req.user.email).map(summary));});
  router.post('/prescriptions',sameOrigin,protect,(req,res)=>{
    if(req.get('X-Prescription-Consent')!=='yes')return res.status(400).json({message:'Consent is required.'});
    const type=req.get('Content-Type');
    if(!accepted.has(type))return res.status(415).json({message:'Choose a PDF, PNG, JPEG or WebP.'});
    if(Number(req.get('Content-Length'))>max)return res.status(413).json({message:'File must be no larger than 5 MiB.'});
    expire();
    if(busy)return res.status(429).json({message:'Another upload is being processed.'});
    if([...records.values()].filter(r=>r.owner===req.user.email).length>=5||records.size>=50||used>=50*1024*1024)return res.status(429).json({message:'Temporary upload storage is full. Delete an old submission.'});
    busy=true;
    req.setTimeout(20000,()=>req.destroy());
    read(req,res,async error=>{
      try {
        if(error)return res.status(error.status===413?413:400).json({message:'Invalid or oversized file.'});
        if(!Buffer.isBuffer(req.body)||!req.body.length||used+req.body.length>50*1024*1024)return res.status(400).json({message:'Empty file or storage limit reached.'});
        req.setTimeout(30000);
        if(!await validate(req.body,type))return res.status(400).json({message:'Invalid or unsupported document.'});
        const id=randomUUID(),iv=randomBytes(12);
        const cipher=createCipheriv('aes-256-gcm',key,iv);
        const encrypted=Buffer.concat([cipher.update(req.body),cipher.final()]);
        fs.writeFileSync(path.join(dir,id),Buffer.concat([iv,cipher.getAuthTag(),encrypted]),{mode:0o600,flag:'wx'});
        const rec={id,type,owner:req.user.email,size:req.body.length,created:Date.now(),submittedAt:new Date().toISOString(),status:'submitted'};
        records.set(id,rec);used+=rec.size;
        res.status(201).json(summary(rec));
      }catch{res.status(500).json({message:'Document submission unavailable.'});}
      finally{req.body=undefined;busy=false;}
    });
  });
  router.get('/prescriptions/:id',protect,(req,res)=>{
    const rec=owned(req,req.params.id);if(!rec)return res.sendStatus(404);
    try {
      const encrypted=fs.readFileSync(path.join(dir,rec.id));
      const cipher=createDecipheriv('aes-256-gcm',key,encrypted.subarray(0,12));
      cipher.setAuthTag(encrypted.subarray(12,28));
      const plain=Buffer.concat([cipher.update(encrypted.subarray(28)),cipher.final()]);
      const ext={'application/pdf':'pdf','image/png':'png','image/jpeg':'jpg','image/webp':'webp'}[rec.type];
      res.set({'Content-Type':'application/octet-stream','Content-Disposition':'attachment; filename="prescription.'+ext+'"','Content-Security-Policy':"sandbox; default-src 'none'"});
      res.send(plain);
    } catch {res.sendStatus(404);}
  });
  router.delete('/prescriptions/:id',sameOrigin,protect,(req,res)=>{
    const rec=owned(req,req.params.id);if(!rec)return res.sendStatus(404);
    deleteRecord(rec);res.sendStatus(204);
  });
  const provider = async(method,route,data) => {
    const response=await fetch('https://api.razorpay.com/v1'+route,{method,headers:{Authorization:'Basic '+Buffer.from(keyId+':'+keySecret).toString('base64'),'Content-Type':'application/json'},body:data?JSON.stringify(data):undefined,signal:AbortSignal.timeout(20000)});
    if(!response.ok)throw new Error('Payment provider unavailable');
    return response.json();
  };
  const getCart = cart => {
    if(!Array.isArray(cart)||!cart.length||cart.length>30)throw new Error('Invalid cart');
    const medicines=JSON.parse(fs.readFileSync(path.join(__dirname,'data','medicines.json'),'utf8'));
    const seen=new Set();
    return cart.map(item=>{
      const med=medicines.find(m=>String(m.id)===String(item.id));
      if(!med||seen.has(String(med.id))||!Number.isInteger(item.quantity)||item.quantity<1||item.quantity>20||!Number.isFinite(Number(med.price))||Number(med.price)<=0)throw new Error('Invalid cart');
      seen.add(String(med.id));
      return {medicineId:med.id,medicineName:med.name,quantity:item.quantity,pricePaise:Math.round(Number(med.price)*100)};
    });
  };
  router.post('/create-order',sameOrigin,protect,json,async(req,res)=>{
    if(!paymentConfigured)return res.status(503).json({message:'Razorpay test credentials have not been configured.'});
    const rx=owned(req,req.body?.prescriptionId);
    if(!rx)return res.status(400).json({message:'Submit your prescription before checkout.'});
    if(rx.status==='paid')return res.status(409).json({message:'This prescription already has a completed test checkout.'});
    if(pending.size>=100||[...pending.values()].filter(p=>p.owner===req.user.email).length>=5)return res.status(429).json({message:'Checkout limit reached.'});
    let cart,amount;
    try{cart=getCart(req.body.cart);amount=Math.round(cart.reduce((n,x)=>n+x.pricePaise*x.quantity,0)*1.18);if(amount<100||amount>1000000)throw new Error('Invalid amount');}
    catch{return res.status(400).json({message:'Invalid cart or test checkout amount.'});}
    const previous=[...pending.entries()].find(([,p])=>p.prescriptionId===rx.id && p.owner===req.user.email);
    if(previous){if(previous[1].amount!==amount||JSON.stringify(previous[1].cart)!==JSON.stringify(cart))return res.status(409).json({message:'An existing test checkout uses a different cart. Submit a new prescription to change the cart.'});return res.json({id:previous[0],amount,currency:'INR',keyId,testMode:true});}
    if(rx.status==='checkout_pending')return res.status(409).json({message:'Test checkout is currently being created.'});
    rx.status='checkout_pending';
    try {
      const order=await provider('POST','/orders',{amount,currency:'INR',receipt:'test_'+randomUUID().replaceAll('-','').slice(0,24)});
      if(!/^order_[A-Za-z0-9]+$/.test(order.id)||order.amount!==amount||order.currency!=='INR')throw new Error('Unexpected order');
      pending.set(order.id,{created:Date.now(),owner:req.user.email,prescriptionId:rx.id,cart,amount});
      res.json({id:order.id,amount,currency:'INR',keyId,testMode:true});
    } catch {rx.status='submitted';res.status(502).json({message:'Razorpay test order could not be created.'});}
  });
  router.post('/verify-payment',sameOrigin,protect,json,async(req,res)=>{
    if(!paymentConfigured)return res.status(503).json({message:'Razorpay test credentials have not been configured.'});
    const {razorpay_order_id:id,razorpay_payment_id:paymentId,razorpay_signature:signature}=req.body||{};
    const order=pending.get(id);
    if(!order||order.owner!==req.user.email||typeof paymentId!=='string'||!/^pay_[A-Za-z0-9]+$/.test(paymentId)||typeof signature!=='string'||!/^([a-fA-F0-9]{64})$/.test(signature))return res.status(400).json({message:'Invalid test payment.'});
    const expected=createHmac('sha256',keySecret).update(id+'|'+paymentId).digest();
    if(!timingSafeEqual(expected,Buffer.from(signature,'hex')))return res.status(400).json({message:'Invalid test payment signature.'});
    try{
      const payment=await provider('GET','/payments/'+paymentId);
      if(payment.order_id!==id||payment.amount!==order.amount||payment.currency!=='INR')return res.status(400).json({message:'Payment details do not match.'});
      if(payment.status!=='captured')return res.status(409).json({message:'Test payment is not captured yet. Check the Razorpay test dashboard.'});
      const rx=owned(req,order.prescriptionId);if(!rx)return res.status(409).json({message:'Prescription expired. Contact the test administrator.'});
      if(!completed.has(id)){
        completed.set(id,{...order,created:Date.now(),timestamp:new Date().toISOString(),paymentId});
        rx.status='paid';
      }
      res.json({verified:true,testMode:true,orderId:id,paymentId});
    }catch{res.status(502).json({message:'Test payment verification unavailable.'});}
  });
  router.get('/private-orders',protect,(req,res)=>{
    expire();
    res.json([...completed.values()].filter(x=>x.owner===req.user.email).flatMap(x=>x.cart.map(item=>({...item,timestamp:x.timestamp,prescriptionId:x.prescriptionId,paymentStatus:'test paid'}))));
  });
  return router;
};
