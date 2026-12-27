const express = require('express');
const { timingSafeEqual, randomBytes } = require('node:crypto');
const fs = require('node:fs');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const path = require('node:path');
const prediction = require('./routes/predictRoute');

const token = process.env.STAGING_TEST_TOKEN;
if (!token || token.length < 32) throw new Error('A staging-only test token is required');
const expected = Buffer.from(token);
const app = express();
const port = Number(process.env.PORT) || 10000;
let active = false;
let attempts = 0;
let day = new Date().toISOString().slice(0,10);
let lastRequest = 0;
app.disable('x-powered-by');
app.get('/health', (req, res) => res.json({status: 'ok'}));
const ui = path.join(__dirname,'staging-ui','dist');
app.use('/assets', express.static(path.join(ui,'assets')));
app.get('/medi.svg', (req,res)=>res.sendFile(path.join(ui,'medi.svg')));
const maxBytes = 5 * 1024 * 1024;
const origin = 'https://medikart-prediction-staging-20261227.onrender.com';
const types = new Set(['image/png','image/jpeg','image/webp']);
const readImage = express.raw({type: () => true, limit: maxBytes, inflate: false});
app.post('/demo/predict', (req,res) => {
  res.set('Cache-Control','no-store');
  if (req.get('Origin') !== origin || req.get('X-Demo-Request') !== 'consented-image') return res.status(403).json({error:'Open the staging website and consent before submitting.'});
  const type = req.get('Content-Type');
  if (!types.has(type)) return res.status(415).json({error:'Choose a PNG, JPEG or WebP image.'});
  if (Number(req.get('Content-Length')) > maxBytes) return res.status(413).json({error:'Image must be no larger than 5 MiB.'});
  const today = new Date().toISOString().slice(0,10);
  if (today !== day) { day = today; attempts = 0; }
  if (active || Date.now() - lastRequest < 3000) return res.status(429).json({error:'A test is in progress or just finished. Try again in a few seconds.'});
  if (attempts >= 30) return res.status(429).json({error:'The daily prediction test limit has been reached.'});
  active = true;
  lastRequest = Date.now();
  attempts += 1;
  req.setTimeout(15000, () => req.destroy());
  readImage(req,res,async error => {
  try {
    if (error || !Buffer.isBuffer(req.body) || !req.body.length) {
      const status = error?.status === 413 ? 413 : 400;
      return res.status(status).json({error:status === 413 ? 'Image must be no larger than 5 MiB.' : 'Provide one valid image.'});
    }
    req.setTimeout(75000);
    const image = req.body;
    const signature = type === 'image/png' ? image.length >= 8 && image.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex')) : type === 'image/jpeg' ? image.length >= 3 && image[0] === 255 && image[1] === 216 && image[2] === 255 : image.length >= 12 && image.toString('ascii',0,4) === 'RIFF' && image.toString('ascii',8,12) === 'WEBP';
    if (!signature) return res.status(400).json({error:'The file is not a valid image of the selected type.'});
    const form = new FormData();
    form.append('image',new Blob([image], {type}),'upload');
    const response = await fetch('http://127.0.0.1:'+port+'/api/predict',{method:'POST',headers:{'X-Staging-Test-Token':token},body:form,signal:AbortSignal.timeout(65000)});
    res.status(response.status).json(await response.json());
  } catch {
    res.status(502).json({error:'The staging prediction could not finish.'});
  } finally { req.body = undefined; active=false; }
  });
});
app.use('/api', (req, res, next) => {
  if(req.path !== '/predict') return next();
  const actual = Buffer.from(req.get('X-Staging-Test-Token') || '');
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return res.sendStatus(401);
  next();
}, prediction);


const secret = randomBytes(32);
const usersPath = path.join(__dirname,'users.json');
const readUsers = () => fs.existsSync(usersPath) ? JSON.parse(fs.readFileSync(usersPath,'utf8')) : [];
const readSession = req => {
  const match = (req.headers.cookie || '').match(/(?:^|;\s*)medikart_staging=([^;]+)/);
  if (!match) return false;
  try { return !!jwt.verify(match[1],secret); } catch { return false; }
};
const protect = (req,res,next) => readSession(req) ? next() : res.status(401).json({message:'Log in to the separate test site first.'});
const sameOrigin = (req,res,next) => req.get('Origin') === origin ? next() : res.status(403).json({message:'Use the separate website.'});
const json = express.json({limit:'32kb'});
const cookieOptions = {httpOnly:true, secure:true, sameSite:'strict', maxAge:3600000};
let authAttempts = 0;
let authWindow = Date.now();
const authLimit = (req,res,next) => {
  if(Date.now()-authWindow>60000){authWindow=Date.now();authAttempts=0;}
  if(++authAttempts>20)return res.status(429).json({message:'Try again in a minute.'});
  next();
};
app.post('/api/login',sameOrigin,authLimit,json,async(req,res)=>{
  try{
    const {email,password}=req.body;
    if(typeof email!=='string'||typeof password!=='string'||email.length>200||password.length>128)return res.status(400).json({message:'Enter a valid test login.'});
    const user=readUsers().find(u=>u.email===email);
    if(!user||!await bcrypt.compare(password,user.password))return res.status(401).json({message:'Invalid credentials'});
    const session=jwt.sign({email:user.email},secret,{expiresIn:'1h'});
    res.cookie('medikart_staging',session,cookieOptions).json({token:session,message:'Login successful'});
  } catch {res.status(500).json({message:'Login unavailable'});}
});
app.post('/api/signup',sameOrigin,authLimit,json,async(req,res)=>{
  try{
    const {username,email,password}=req.body;
    if(typeof username!=='string'||username.length>100||typeof email!=='string'||!/@example\.(com|org|net)$/i.test(email)||email.length>200||typeof password!=='string'||password.length<6||password.length>72)return res.status(400).json({message:'Create a dummy account with an example.com email and a test password (6–72 characters).'});
    const users=readUsers();
    if(users.some(u=>u.email===email))return res.status(400).json({message:'Email already in use'});
    if(users.length>=500)return res.status(429).json({message:'Test account limit reached'});
    users.push({username,email,password:await bcrypt.hash(password,10)});
    fs.writeFileSync(usersPath,JSON.stringify(users,null,2));
    res.status(201).json({message:'Signup successful'});
  } catch {res.status(500).json({message:'Signup unavailable'});}
});
app.post('/api/logout',sameOrigin,(req,res)=>res.clearCookie('medikart_staging',{httpOnly:true,secure:true,sameSite:'strict'}).json({message:'Signed out'}));
app.get('/api/session',(req,res)=>res.json({authenticated:readSession(req)}));
const adminRoutes = require('./routes/adminRoutes');
const doctorRoutes = require('./routes/doctorRoutes');
const medicineRoutes = require('./routes/medicineRoutes');
const orderController = require('./controllers/orderController');
const privateMutation = (req,res,next) => req.method==='GET' ? next() : sameOrigin(req,res,()=>protect(req,res,next));
app.use('/api/admin',protect,privateMutation,json,adminRoutes);
app.use('/api/doctors',protect,privateMutation,json,doctorRoutes);
app.use('/api/medicines',privateMutation,json,medicineRoutes);
app.use('/images',express.static(path.join(__dirname,'routes','images'),{setHeaders:res=>res.set('X-Content-Type-Options','nosniff')}));
app.get('/api/order-history',protect,orderController.getOrderHistory);
app.use('/uploads',protect,express.static(path.join(__dirname,'uploads'),{setHeaders:res=>{res.set('X-Content-Type-Options','nosniff');res.set('Content-Disposition','attachment');}}));
app.post('/api/orders',sameOrigin,protect,json,(req,res)=>{
  try {
    if(!Array.isArray(req.body?.cart)||req.body.cart.length<1||req.body.cart.length>30)return res.status(400).json({message:'Choose test catalogue items.'});
    const medicines=JSON.parse(fs.readFileSync(path.join(__dirname,'data','medicines.json'),'utf8'));
    const ordersPath=path.join(__dirname,'data','orders.json');
    const orders=JSON.parse(fs.readFileSync(ordersPath,'utf8'));
    if(orders.length>=1000)return res.status(429).json({message:'Test history limit reached.'});
    const next=req.body.cart.map(item=>{
      const med=medicines.find(m=>String(m.id)===String(item.id));
      if(!med||!Number.isInteger(item.quantity)||item.quantity<1||item.quantity>20)throw new Error('Invalid test cart');
      return {medicineId:med.id,medicineName:med.name,quantity:item.quantity,age:30,address:'Synthetic comparison order',pincode:'000000',prescription:null,timestamp:new Date().toISOString()};
    });
    fs.writeFileSync(ordersPath,JSON.stringify([...orders,...next],null,2));
    res.json({message:'Test order saved. No payment or actual order occurred.',orders:next});
  } catch {res.status(400).json({message:'Invalid test order.'});}
});
app.post(['/api/create-order','/api/verify-payment'],sameOrigin,(req,res)=>res.status(403).json({message:'Real payments are disabled on this separate test website.'}));
app.use('/api',(req,res)=>res.sendStatus(404));
app.get('*',(req,res)=>{res.set('Cache-Control','no-store');res.sendFile(path.join(ui,'index.html'));});
app.use((req,res)=>res.sendStatus(404));
app.use((error,req,res,next)=>{if(res.headersSent)return next(error);res.status(error.code==='LIMIT_FILE_SIZE'?413:400).json({message:'Invalid test request.'});});
const server = app.listen(port, '0.0.0.0', () => console.log('MediKart comparison service ready'));
server.requestTimeout=25000;
server.headersTimeout=10000;
