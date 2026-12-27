import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import Navbar from "./login/Navbar";
import LandingPage from "./login/LandingPage";
import HomePage from "./components/HomePage";
import UploadForm from "./components/UploadForm";
import BuyMedicine from "./components/Medicine_Buy/BuyMedicine";
export default function App() {
  return <Router><Navbar/><div className="pt-32 md:pt-28 min-h-screen bg-gray-100">
    <div className="bg-amber-100 border-b border-amber-300 text-amber-900 text-center py-2 px-4 text-sm font-medium">Separate staging website • Synthetic data only • No purchases, personal records or production changes</div>
    <Routes>
      <Route path="/" element={<LandingPage/>}/><Route path="/landing" element={<LandingPage/>}/>
      <Route path="/home" element={<HomePage/>}/><Route path="/skin_detection" element={<UploadForm/>}/>
      <Route path="/user" element={<BuyMedicine/>}/>
      <Route path="*" element={<Navigate to="/" replace/>}/>
    </Routes>
  </div></Router>;
}
