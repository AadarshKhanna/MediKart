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
  try { const user=jwt.verify(match[1],secret); return typeof user.email==='string' ? {email:user.email} : false; } catch { return false; }
};
const protect = (req,res,next) => {req.user=readSession(req); if(!req.user)return res.status(401).json({message:'Log in to the separate test site first.'}); next();};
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
const normalizeEmail = value => typeof value==='string' ? value.trim().toLowerCase() : '';
const validEmail = email => {
  if(!email||email.length>254)return false;
  const parts=email.split('@');if(parts.length!==2)return false;
  const [local,domain]=parts;
  if(!local||local.length>64||local.startsWith('.')||local.endsWith('.')||local.includes('..')||!(/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+$/i.test(local)))return false;
  const labels=domain.split('.');
  return labels.length>=2&&labels.every(label=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label))&&/^[a-z][a-z0-9-]*$/i.test(labels[labels.length-1]);
};
const validPassword = value => typeof value==='string' && Buffer.byteLength(value,'utf8')>=6 && Buffer.byteLength(value,'utf8')<=72;
app.post('/api/login',sameOrigin,authLimit,json,async(req,res)=>{
  try{
    const email=normalizeEmail(req.body?.email),password=req.body?.password;
    if(!validEmail(email)||typeof password!=='string'||!password||Buffer.byteLength(password,'utf8')>72)return res.status(400).json({message:'Enter a valid email and password.'});
    const user=readUsers().find(u=>normalizeEmail(u.email)===email);
    if(!user||typeof user.password!=='string'||!await bcrypt.compare(password,user.password))return res.status(401).json({message:'Invalid credentials'});
    const session=jwt.sign({email},secret,{expiresIn:'1h'});
    res.cookie('medikart_staging',session,cookieOptions).json({token:session,message:'Login successful'});
  } catch {res.status(500).json({message:'Login unavailable'});}
});
app.post('/api/signup',sameOrigin,authLimit,json,async(req,res)=>{
  try{
    const username=typeof req.body?.username==='string'?req.body.username.trim():'',email=normalizeEmail(req.body?.email),password=req.body?.password;
    if(!username||username.length>100||!validEmail(email)||!validPassword(password))return res.status(400).json({message:'Enter a username, valid email address, and a password of 6–72 UTF-8 bytes.'});
    const exists=users=>users.some(u=>normalizeEmail(u.email)===email);
    if(exists(readUsers()))return res.status(409).json({message:'Email already in use'});
    const hashed=await bcrypt.hash(password,10);
    const users=readUsers();
    if(exists(users))return res.status(409).json({message:'Email already in use'});
    if(users.length>=500)return res.status(429).json({message:'Test account limit reached'});
    users.push({username,email,password:hashed});
    fs.writeFileSync(usersPath,JSON.stringify(users,null,2));
    res.status(201).json({message:'Signup successful'});
  } catch {res.status(500).json({message:'Signup unavailable'});}
});
app.post('/api/logout',sameOrigin,(req,res)=>res.clearCookie('medikart_staging',{httpOnly:true,secure:true,sameSite:'strict'}).json({message:'Signed out'}));
app.get('/api/session',(req,res)=>res.json({authenticated:!!readSession(req)}));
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
app.use('/api',require('./privateCheckout')({protect,sameOrigin}));
app.post('/api/orders',sameOrigin,protect,(req,res)=>res.status(409).json({message:'Use the authenticated prescription and test-payment workflow.'}));
app.use('/api',(req,res)=>res.sendStatus(404));
app.get('*',(req,res)=>{res.set('Cache-Control','no-store');res.sendFile(path.join(ui,'index.html'));});
app.use((req,res)=>res.sendStatus(404));
app.use((error,req,res,next)=>{if(res.headersSent)return next(error);res.status(error.code==='LIMIT_FILE_SIZE'?413:400).json({message:'Invalid test request.'});});
const server = app.listen(port, '0.0.0.0', () => console.log('MediKart comparison service ready'));
server.requestTimeout=25000;
server.headersTimeout=10000;
