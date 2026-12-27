import React,{useEffect,useState} from 'react';
import axios from 'axios';
const RazorpayPayment=({amount,cart,prescriptionId,onSuccess,onFailure})=>{
  const [available,setAvailable]=useState(false);
  const [loading,setLoading]=useState(false);
  const [error,setError]=useState('');
  useEffect(()=>{axios.get('/api/payment-config').then(r=>setAvailable(r.data.available===true&&r.data.testMode===true)).catch(()=>setAvailable(false));},[]);
  const loadScript=()=>new Promise(resolve=>{
    if(window.Razorpay)return resolve(true);
    const script=document.createElement('script');
    script.src='https://checkout.razorpay.com/v1/checkout.js';
    script.onload=()=>resolve(true);script.onerror=()=>resolve(false);
    document.body.appendChild(script);
  });
  const fail=message=>{setLoading(false);setError(message||'Razorpay test payment failed.');onFailure?.({message});};
  const pay=async()=>{
    if(!available||!prescriptionId||loading)return;
    setLoading(true);setError('');
    try{
      const {data:order}=await axios.post('/api/create-order',{cart,prescriptionId},{timeout:30000});
      if(order.testMode!==true||!/^rzp_test_/.test(order.keyId))throw new Error('Only Razorpay test keys can be used.');
      if(!await loadScript())throw new Error('Razorpay checkout could not load.');
      const checkout=new window.Razorpay({
        key:order.keyId,amount:order.amount,currency:order.currency,order_id:order.id,name:'MediKart',description:'Test medicine checkout — no real payment',
        handler:async response=>{
          try{
            const {data}=await axios.post('/api/verify-payment',{razorpay_order_id:response.razorpay_order_id,razorpay_payment_id:response.razorpay_payment_id,razorpay_signature:response.razorpay_signature},{timeout:30000});
            if(data.verified!==true||data.testMode!==true)throw new Error('Test payment was not verified.');
            setLoading(false);onSuccess(data);
          }catch(e){fail(e.response?.data?.message||e.message);}
        },theme:{color:'#3B82F6'},modal:{ondismiss:()=>setLoading(false)}
      });
      checkout.on('payment.failed',()=>fail('Razorpay test payment failed.'));
      checkout.open();
    }catch(e){fail(e.response?.data?.message||e.message);}
  };
  return <div>
    <p style={{fontSize:13}}>Razorpay Test Mode only. Use test payment details, never real bank or card details. No actual payment or fulfillment.</p>
    {!available&&<p style={{color:'#92400e'}}>Razorpay test credentials are not configured. Prescription submission still works.</p>}
    {error&&<p role="alert" style={{color:'#b91c1c'}}>{error}</p>}
    <button type="button" onClick={pay} disabled={!available||!prescriptionId||loading} style={{width:'100%',padding:'12px 24px',backgroundColor:available&&prescriptionId?'#3B82F6':'#94A3B8',color:'white',fontWeight:'bold',borderRadius:'8px'}}>{loading?'Processing test checkout...':`Pay ₹${amount} (Test Mode)`}</button>
  </div>;
};
export default RazorpayPayment;
