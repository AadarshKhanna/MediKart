import React, {useEffect, useState} from 'react';
import {Link} from 'react-router-dom';
import './UploadForm.css';
const sample = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNgYGAAAAAEAAH2FzhVAAAAAElFTkSuQmCC';
const accepted = new Set(['image/png','image/jpeg','image/webp']);
const UploadForm = () => {
  const [file,setFile] = useState(null);
  const [preview,setPreview] = useState('');
  const [consent,setConsent] = useState(false);
  const [result,setResult] = useState(null);
  const [loading,setLoading] = useState(false);
  const [inputKey,setInputKey] = useState(0);
  useEffect(() => {
    if (!file) {setPreview(''); return;}
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  },[file]);
  const choose = chosen => {
    setResult(null); setFile(null); setConsent(false);
    if (!chosen) return;
    if (!accepted.has(chosen.type)) {setResult({error:'Choose a PNG, JPEG or WebP image.'});return;}
    if (!chosen.size || chosen.size > 5*1024*1024) {setResult({error:'Image must be nonempty and no larger than 5 MiB.'});return;}
    setFile(chosen);
  };
  const chooseSample = async () => {
    setInputKey(key=>key+1);
    choose(new File([await (await fetch(sample)).blob()],'synthetic.png',{type:'image/png'}));
  };
  const handleSubmit = async e => {
    e.preventDefault(); if (!file || !consent || loading) return;
    setLoading(true); setResult(null);
    try {
      const response = await fetch('/demo/predict',{method:'POST',headers:{'X-Demo-Request':'consented-image','Content-Type':file.type},body:file,signal:AbortSignal.timeout(95000)});
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Prediction failed. Please try again.');
      setResult(data);
    } catch(error) {setResult({error:error.name==='TimeoutError'?'The test timed out. Try again.':error.message || 'Prediction failed. Please try again.'});}
    finally {setLoading(false);}
  };
  return <div className="upload-container">
    <Link to="/home" className="text-blue-700 underline block text-left mb-4">← Back to portal</Link>
    <h1 className="text-2xl font-bold">Skin Disease Detector</h1>
    <p className="bg-amber-100 text-amber-900 rounded p-3 mt-3 text-sm"><strong>Experimental prototype, not a medical diagnosis.</strong> The model score is not a clinically validated probability. Do not use it to decide treatment.</p>
    <form onSubmit={handleSubmit} className="upload-form">
      <label className="drop-zone">
        <span className="block font-semibold mb-2">Choose your image (PNG, JPEG, WebP, maximum 5 MiB)</span>
        <input key={inputKey} type="file" accept="image/png,image/jpeg,image/webp" aria-label="Choose your image" onChange={e=>choose(e.target.files?.[0])} disabled={loading} className="w-full text-sm"/>
        {preview && <img src={preview} alt="Selected image preview" className="sample-preview" style={{maxHeight:180,maxWidth:'100%',objectFit:'contain',margin:'12px auto'}}/>}
      </label>
      <button type="button" onClick={chooseSample} disabled={loading} className="underline text-blue-700">Use built-in synthetic sample instead</button>
      <p className="text-sm text-gray-700 text-left">Your image is sent to this separate Render test service for processing in memory. The application does not save uploaded images or prediction results. Avoid identifying or sensitive images and upload only images you have permission to use.</p>
      <label className="flex gap-2 text-left text-sm"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)} disabled={loading}/><span>I have permission to use this image and consent to sending it for this prototype test.</span></label>
      <button type="submit" className="submit-btn" disabled={!file || !consent || loading}>{loading ? 'Predicting...' : 'Predict'}</button>
      {file && <button type="button" disabled={loading} onClick={()=>{setFile(null);setConsent(false);setResult(null);setInputKey(key=>key+1);}} className="text-gray-700 underline">Clear image and result</button>}
    </form>
    {result && <div className="result-card" role="status" aria-live="polite">{result.error ? <p className="error">{result.error}</p> : <>
      <h2 className="text-xl font-semibold">Prediction Result</h2>
      <p><strong>Experimental model output:</strong> {result.disease}</p>
      <p><strong>Model score:</strong> {(result.confidence * 100).toFixed(2)}%</p>
      <p className="mt-3 text-sm">Not a diagnosis or medical recommendation. This score does not establish whether a disease is present. Consult a qualified healthcare professional for medical concerns.</p>
    </>}</div>}
  </div>;
};
export default UploadForm;
