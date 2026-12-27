import { Link } from "react-router-dom";
import logoimg from "../assets/logoimg.png";
export default function Navbar(){
 return <nav className="fixed top-0 left-0 w-full z-50 bg-white shadow-md py-3 px-4 md:px-6 flex flex-wrap justify-between items-center gap-3">
   <Link to="/" className="flex items-center gap-2"><img src={logoimg} alt="" className="w-12 h-12"/><h1 className="text-2xl font-bold text-blue-600">MediKart</h1></Link>
   <div className="flex items-center gap-4 flex-wrap text-sm md:text-base">
     <Link to="/" className="text-gray-700 hover:text-blue-600">Home</Link><a href="/#about" className="text-gray-700 hover:text-blue-600">About</a>
     <Link to="/home" className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700">Demo portal</Link>
     <span className="text-gray-500" title="Admin is unavailable in staging">Admin (disabled)</span>
   </div></nav>
}
