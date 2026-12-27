import React from 'react';
const RazorpayPayment = ({amount,onSuccess}) => <div><p>Test-only checkout. No real payment is made or order placed.</p><button onClick={()=>onSuccess({simulated:true})} style={{width:'100%',padding:'12px 24px',backgroundColor:'#3B82F6',color:'white',fontWeight:'bold',borderRadius:'8px'}}>Simulate payment of ₹{amount}</button></div>;
export default RazorpayPayment;
