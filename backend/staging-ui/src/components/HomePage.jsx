import { Link } from 'react-router-dom';
export default function HomePage(){return <div className="min-h-screen bg-gradient-to-br from-blue-50 to-white flex flex-col items-center justify-center p-6">
  <h1 className="text-4xl md:text-5xl font-bold text-gray-800 mb-12 text-center">Welcome to <span className="text-blue-600">HealthCare Portal</span></h1>
  <div className="grid grid-cols-1 md:grid-cols-2 gap-10 w-full max-w-5xl">
    <Link to="/user" className="bg-white rounded-2xl shadow-lg p-8 transition hover:shadow-2xl hover:scale-105 border border-gray-200"><h2 className="text-2xl font-semibold text-blue-700 mb-4">Medicine</h2><p className="text-gray-600">Explore a sample catalog and cart. Checkout and prescriptions are disabled.</p></Link>
    <Link to="/skin_detection" className="bg-white rounded-2xl shadow-lg p-8 transition hover:shadow-2xl hover:scale-105 border border-gray-200"><h2 className="text-2xl font-semibold text-pink-700 mb-4">Skin Detection</h2><p className="text-gray-600">Test the repaired model with your own image or a synthetic sample. Not a medical diagnosis.</p></Link>
  </div></div>}
