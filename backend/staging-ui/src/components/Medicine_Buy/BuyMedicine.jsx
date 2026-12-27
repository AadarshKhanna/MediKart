import { useState } from 'react';
import { Link } from 'react-router-dom';
const items=[{name:'Sample package A',price:25},{name:'Sample package B',price:50},{name:'Sample package C',price:75}];
export default function BuyMedicine(){
 const [cart,setCart]=useState({});
 const total=items.reduce((s,i)=>s+i.price*(cart[i.name]||0),0);
 function change(name,delta){setCart(c=>({...c,[name]: Math.max(0,Math.min(9,(c[name]||0)+delta))}));}
 return <main className="max-w-4xl mx-auto px-6 py-10">
  <Link to="/home" className="text-blue-700 underline">← Back to portal</Link>
  <h1 className="text-3xl font-bold text-blue-700 mt-4">Medicine – sample catalog</h1>
  <p className="text-gray-600 mt-2">These are fictional items for testing cart interactions. No medication claims, actual purchases, prescriptions or payments are supported.</p>
  <div className="grid md:grid-cols-3 gap-4 mt-8">{items.map(i=><article key={i.name} className="bg-white rounded-xl shadow p-6 border border-gray-200"><div className="bg-blue-50 rounded-lg h-24 grid place-items-center text-blue-700 font-bold">SAMPLE</div><h2 className="font-semibold mt-3">{i.name}</h2><p>₹{i.price} demo value</p><div className="flex gap-3 items-center mt-3"><button aria-label={'Remove '+i.name} onClick={()=>change(i.name,-1)} className="px-3 py-2 bg-gray-200 rounded">−</button><span>{cart[i.name]||0}</span><button onClick={()=>change(i.name,1)} aria-label={'Add '+i.name} className="px-3 py-2 bg-blue-600 text-white rounded">+</button></div></article>)}</div>
  <section className="mt-8 rounded-xl border border-gray-200 bg-white p-6"><h2 className="text-xl font-semibold">Demo Cart</h2><p className="mt-2" role="status">Demo total: ₹{total}</p><div className="flex gap-3 mt-4"><button className="bg-gray-200 p-3 rounded" onClick={()=>setCart({})}>Reset Cart</button><button disabled className="bg-gray-400 text-white p-3 rounded">Checkout disabled</button></div></section>
 </main>
}
