import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import './UploadForm.css';
const sample = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNgYGAAAAAEAAH2FzhVAAAAAElFTkSuQmCC';
const UploadForm = () => {
  const [file,setFile] = useState(false);
  const [result,setResult] = useState(null);
  const [loading,setLoading] = useState(false);
  const handleSubmit = async (e) => {
    e.preventDefault(); if (!file || loading) return;
    setLoading(true); setResult(null);
    try {
      const response = await fetch('/demo/predict',{method:'POST',headers:{'X-Demo-Request':'synthetic'}});
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Prediction failed. Please try again.');
      setResult(data);
    } catch(error) {setResult({error:error.message || 'Prediction failed. Please try again.'});}
    finally {setLoading(false);}
  };
  return <div className="upload-container">
    <Link to="/home" className="text-blue-700 underline block text-left mb-4">← Back to portal</Link>
    <h1 className="text-2xl font-bold">Skin Disease Detector</h1>
    <p className="text-sm text-gray-600 mt-2">Staging only. Select the built-in synthetic image to verify the prediction flow. Personal images are not accepted.</p>
    <form onSubmit={handleSubmit} className="upload-form">
      <button type="button" className="drop-zone" onClick={()=>{setFile(true);setResult(null);}} disabled={loading}>
        {file ? <><img src={sample} alt="Synthetic black square" className="sample-preview"/><p>synthetic.png selected</p></> : <p>Click to select synthetic test image</p>}
      </button>
      <button type="submit" className="submit-btn" disabled={!file || loading}>{loading ? 'Predicting...' : 'Predict'}</button>
    </form>
    {result && <div className="result-card" role="status" aria-live="polite">{result.error ? <p className="error">{result.error}</p> : <>
      <h2 className="text-xl font-semibold">Prediction Result</h2>
      <p><strong>Model output:</strong> {result.disease}</p>
      <p><strong>Model score:</strong> {(result.confidence * 100).toFixed(2)}%</p>
      <p><strong>Suggestion:</strong> {result.suggestion}</p>
      <p className="mt-3 text-sm">The input is a synthetic square. Its arbitrary class is not a medical diagnosis. Medication recommendations and purchases are disabled.</p>
    </>}</div>}
  </div>;
};
export default UploadForm;
