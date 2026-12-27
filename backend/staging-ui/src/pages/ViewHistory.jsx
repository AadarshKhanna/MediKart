import React, { useState, useEffect } from "react";
import axios from "axios";
import Navbar from "../login/Navbar";
const API_URL = import.meta.env.VITE_API_URL;

const ViewHistory = () => {
  const [orders, setOrders] = useState([]);
  const [prescriptions,setPrescriptions]=useState([]);
  const [privateOrders,setPrivateOrders]=useState([]);
  const [notice,setNotice]=useState('');
  const deletePrescription=async id=>{if(!window.confirm('Delete this private prescription?'))return;try{await axios.delete('/api/prescriptions/'+id);setPrescriptions(prev=>prev.filter(x=>x.id!==id));}catch{setNotice('Unable to delete this document.');}};

  useEffect(() => {
    axios
      .get(`${API_URL}/api/order-history`)
      .then((response) => setOrders(response.data))
      .catch(()=>setNotice("Log in to view order history."));
    axios.get("/api/prescriptions").then(r=>setPrescriptions(r.data)).catch(()=>{});
    axios.get("/api/private-orders").then(r=>setPrivateOrders(r.data)).catch(()=>{});
  }, []);

  return (
    <div style={styles.container}>
      <Navbar />
      <h2 style={styles.heading}>Order History</h2>
      {notice&&<p>{notice}</p>}
      <section style={styles.bill}><h3>My private prescription submissions</h3><p>Temporary storage; files expire after 24 hours or on restart/redeployment.</p>{!prescriptions.length&&<p>No private submissions found.</p>}{prescriptions.map(rx=><div key={rx.id} style={{borderTop:'1px solid #ddd',padding:'8px'}}><p>{new Date(rx.submittedAt).toLocaleString()} · {rx.status} · {Math.ceil(rx.size/1024)} KiB</p><a href={'/api/prescriptions/'+rx.id}>Download my prescription</a> | <button onClick={()=>deletePrescription(rx.id)}>Delete</button></div>)}</section>
      {privateOrders.map((order,i)=><div key={'private-'+i} style={styles.bill}><h3>Private test order</h3><p>{order.medicineName} × {order.quantity}</p><p>Razorpay test payment verified</p></div>)}
      {orders.length === 0 ? (
        <p style={styles.noOrders}>No orders found.</p>
      ) : (
        orders.map((order, index) => (
          <div key={index} style={styles.bill}>
            <h3>Bill #{index + 1}</h3>
            <p><strong>Medicine Name:</strong> {order.medicineName}</p>
            <p><strong>Quantity:</strong> {order.quantity}</p>
            <p><strong>Age:</strong> {order.age}</p>
            <p><strong>Address:</strong> {order.address}</p>
            <p><strong>Pincode:</strong> {order.pincode}</p>
            <p><strong>Order Date:</strong> {new Date(order.timestamp).toLocaleString()}</p>
            {/* <p><strong>Prescription:</strong> 
              <a href={`/uploads/${order.prescription}`} target="_blank" rel="noopener noreferrer">
                View Prescription
              </a>
            </p> */}
          </div>
        ))
      )}
    </div>
  );
};

const styles = {
  container: {
    padding: "20px",
    paddingTop: "100px",
    fontFamily: "Arial, sans-serif",
    backgroundColor: "#f4f4f9",
  },
  heading: {
    textAlign: "center",
    marginBottom: "20px",
    fontSize: "28px",
    fontWeight: "bold",
    color: "#2c3e50",
    textTransform: "uppercase",
    letterSpacing: "1px",
    borderBottom: "3px solid #3498db",
    display: "inline-block",
    paddingBottom: "5px",
  },
  noOrders: {
    textAlign: "center",
    fontSize: "18px",
    color: "#7f8c8d",
  },
  bill: {
    backgroundColor: "#fff",
    padding: "15px",
    borderRadius: "10px",
    boxShadow: "0 4px 8px rgba(0, 0, 0, 0.1)",
    marginBottom: "15px",
    maxWidth: "500px",
    margin: "0 auto",
  },
};

export default ViewHistory;
