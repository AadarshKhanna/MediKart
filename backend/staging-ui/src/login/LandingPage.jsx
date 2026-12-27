import { useNavigate } from "react-router-dom";
export default function LandingPage(){
 const navigate=useNavigate();
 return <div className="min-h-screen bg-gray-100">
  <section className="flex flex-col items-center justify-center text-center py-16 px-6">
    <h1 className="text-4xl md:text-5xl font-extrabold text-blue-800 mb-4">Your Unified E-Healthcare Solution</h1>
    <p className="text-gray-700 max-w-3xl text-lg">Explore MediKart's healthcare portal and test the repaired skin prediction feature in this separate website. Catalog content is synthetic; the image test accepts consented uploads.</p>
    <button onClick={()=>navigate("/home")} className="mt-6 bg-blue-600 text-white px-8 py-3 text-lg rounded-lg hover:bg-blue-700 transition shadow-md">Get Started</button>
  </section>
  <section id="about" className="py-16 bg-white px-6"><div className="max-w-6xl mx-auto grid md:grid-cols-3 gap-8 text-center">
    <div className="p-6 border rounded-lg shadow-md"><h3 className="text-xl font-semibold text-blue-700">Centralized Health Records</h3><p className="text-gray-600 mt-2">Disabled in this staging copy. No health records or reports are stored.</p></div>
    <div className="p-6 border rounded-lg shadow-md"><h3 className="text-xl font-semibold text-blue-700">Appointments &amp; Tests</h3><p className="text-gray-600 mt-2">Live appointments and lab orders are disabled in this demo.</p></div>
    <div className="p-6 border rounded-lg shadow-md"><h3 className="text-xl font-semibold text-blue-700">Skin Detection</h3><p className="text-gray-600 mt-2">Try an image or synthetic sample through the repaired prediction backend.</p></div>
  </div></section>
  <section className="py-12 bg-blue-600 text-white text-center px-6"><h2 className="text-3xl font-bold">Try the Separate Demo</h2><p className="mt-2 text-lg">No sign-up or personal details needed.</p><button onClick={()=>navigate("/home")} className="mt-6 bg-white text-blue-600 px-8 py-3 text-lg rounded-lg hover:bg-gray-200 transition shadow-md">Open Portal</button></section>
 </div>;
}
