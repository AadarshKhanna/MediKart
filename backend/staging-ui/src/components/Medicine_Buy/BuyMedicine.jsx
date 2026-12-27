import React, { useState, useEffect } from "react";
import axios from "axios";
import Navbar from "../../login/Navbar";
import { FaShoppingCart } from "react-icons/fa";
import RazorpayPayment from '../RazorpayPayment'; // Adjust the path if needed
import './BuyMedicine.css';
const API_URL = import.meta.env.VITE_API_URL;

const BuyMedicine = () => {
  const [medicines, setMedicines] = useState([]);
  const [cart, setCart] = useState([]);
  const [showCart, setShowCart] = useState(false);
  const [showCheckout, setShowCheckout] = useState(false);

  const subtotal = cart.reduce((total, item) => total + item.price * item.quantity, 0);
const gstAmount = subtotal * 0.18;
const totalAmount = subtotal + gstAmount;

  const [address, setAddress] = useState("");
  const [pincode, setPincode] = useState("");
  const [age, setAge] = useState("");
  const [prescription, setPrescription] = useState(null);
  const [prescriptionId,setPrescriptionId]=useState(null);
  const [consent,setConsent]=useState(false);
  const [uploading,setUploading]=useState(false);
  const [uploadMessage,setUploadMessage]=useState('');
  const uploadPrescription=async()=>{
    if(!prescription||!consent||uploading)return;
    if(!['application/pdf','image/jpeg','image/png','image/webp'].includes(prescription.type)||!prescription.size||prescription.size>5*1024*1024){setUploadMessage('Choose a PDF, PNG, JPEG or WebP up to 5 MiB.');return;}
    setUploading(true);setUploadMessage('');
    try{const {data}=await axios.post('/api/prescriptions',prescription,{headers:{'Content-Type':prescription.type,'X-Prescription-Consent':'yes'},timeout:40000});setPrescriptionId(data.id);setUploadMessage('Prescription submitted privately. You can view or delete it from View History.');}
    catch(e){setUploadMessage(e.response?.status===401?'Log in to the test website before submitting.':e.response?.data?.message||'Prescription submission failed.');}
    finally{setUploading(false);}
  };
  const getCartQuantity = () => {
  return cart.reduce((total, item) => total + item.quantity, 0);
};

  useEffect(() => {
    axios
      .get(`${API_URL}/api/medicines`)
      .then((response) => {
        const medicinesWithImages = response.data.map((medicine) => ({
          ...medicine,
          image: medicine.image
            ? `${API_URL}/images/${medicine.image}`
            : null,
        }));
        setMedicines(medicinesWithImages);
      })
      .catch((error) => console.error("Error fetching medicines:", error));
  }, []);

  const addToCart = (medicine) => {
    const existing = cart.find((item) => item.id === medicine.id);
    if (existing) {
      setCart(
        cart.map((item) =>
          item.id === medicine.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        )
      );
    } else {
      setCart([...cart, { ...medicine, quantity: 1 }]);
    }
  };

  const removeFromCart = (id) => {
    setCart(cart.filter((item) => item.id !== id));
  };

  const increaseQuantity = (id) => {
    setCart(
      cart.map((item) =>
        item.id === id ? { ...item, quantity: item.quantity + 1 } : item
      )
    );
  };

const decreaseQuantity = (id) => {
  const item = cart.find((item) => item.id === id);
  if (item.quantity === 1) {
    // Remove from cart
    removeFromCart(id);
  } else {
    setCart(
      cart.map((item) =>
        item.id === id ? { ...item, quantity: item.quantity - 1 } : item
      )
    );
  }
};

const calculateTotal = () => {
  return cart.reduce((total, item) => total + item.price * item.quantity, 0);
};

const handlePaymentSuccess = () => {
  alert("Razorpay test payment verified. No real money or order fulfillment.");
  setCart([]);setAddress("");setAge("");setPincode("");setPrescription(null);setPrescriptionId(null);setConsent(false);setUploadMessage("");setShowCheckout(false);setShowCart(false);
};
const handlePaymentFailure = (error) => {
  
  setUploadMessage(error.message || "Test payment failed.");
};

  const handleCheckout = () => {
    setShowCheckout(true);
  };

const submitOrder = () => handlePaymentSuccess();


  return (
    
    <div style={styles.container}>
    <Navbar/>
      <p style={{marginTop:'100px',color:'#92400e',textAlign:'center'}}>Comparison website: authenticated private prescription submission and Razorpay test-only checkout. No actual medicine order is fulfilled. Use synthetic test documents and dummy account details.</p>
      <div className="header-bar">
        {showCart ? (
          <button onClick={() => setShowCart(false)} className="back-button">
            ⬅ Back
          </button>
        ) : (
          <div></div> // Keeps spacing consistent when cart is closed
        )}
        <div style={{ position: "relative", cursor: "pointer" }} onClick={() => setShowCart(!showCart)}>
          <FaShoppingCart size={30} className="cart-icon" />
          {getCartQuantity() > 0 && (
            <div style={{
              position: "absolute",
              top: -5,
              right: -10,
              backgroundColor: "red",
              color: "white",
              borderRadius: "50%",
              padding: "2px 6px",
              fontSize: "12px",
            }}>
              {getCartQuantity()}
            </div>
          )}
        </div>
      </div>

      {showCart ? (
        <div>
          <h2 style={styles.heading}>Cart</h2>
          {cart.length === 0 ? (
            <p>No items in cart</p>
          ) : (
            <div>
              {cart.map((item) => (
                <div
                  key={item.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "10px",
                    borderBottom: "1px solid #ccc",
                  }}
                >
                  <div style={{ flex: 2 }}>{item.name}</div>
                  <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <button onClick={() => decreaseQuantity(item.id)} style={{ marginRight: 5 }}>-</button>
                    <span>{item.quantity}</span>
                    <button onClick={() => increaseQuantity(item.id)} style={{ marginLeft: 5 }}>+</button>
                  </div>
                  <div style={{ flex: 1, textAlign: "center" }}>₹{item.price * item.quantity}</div>
                  <div style={{ flex: 0.5, textAlign: "center" }}>
                    <button
                      onClick={() => removeFromCart(item.id)}
                      style={{
                        backgroundColor: "red",
                        color: "white",
                        border: "none",
                        padding: "6px 10px",
                        borderRadius: "5px",
                        cursor: "pointer"
                      }}
                    >
                      🗑️
                    </button>
                  </div>
                </div>
              ))}
              <p>
                <strong>Total:</strong> ₹
                {cart.reduce((total, item) => total + item.price * item.quantity, 0)}
              </p>

              <button style={styles.checkoutButton} onClick={handleCheckout}>
                Proceed to Checkout
              </button>
            </div>
          )}
        </div>
      ) : (
        <>
          <h2 style={styles.heading}>Available Medicines</h2>
          <div style={styles.medicineList}>
            {medicines.map((medicine) => (
              <div key={medicine.id} className="card">
                <img src={medicine.image} alt={medicine.name} style={styles.image} />
                <h3>{medicine.name}</h3>
                <p>{medicine.description}</p>
                <p>₹{medicine.price}</p>
                {(() => {
                  const itemInCart = cart.find((item) => item.id === medicine.id);
                  return itemInCart ? (
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "10px" }}>
                      <button onClick={() => decreaseQuantity(medicine.id)}>-</button>
                      <span>{itemInCart.quantity}</span>
                      <button onClick={() => increaseQuantity(medicine.id)}>+</button>
                    </div>
                  ) : (
                    <button style={styles.button} onClick={() => addToCart(medicine)}>
                      Add to Cart
                    </button>
                  );
                })()}
              </div>
            ))}
          </div>
        </>
      )}

      {showCheckout && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            width: "100%",
            height: "100%",
            backgroundColor: "rgba(0,0,0,0.5)",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            zIndex: 999,
          }}
        >
          <div
            style={{
              backgroundColor: "white",
              padding: 20,
              borderRadius: 10,
              width: "90%",
              maxWidth: "400px",
              maxHeight:"90vh",overflowY:"auto",
            }}
          >
            <h3>Checkout</h3>
            <input
              type="text"
              placeholder="Enter Address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              style={styles.input}
            />
            <input
              type="number"
              placeholder="Enter Pincode"
              value={pincode}
              onChange={(e) => setPincode(e.target.value)}
              style={styles.input}
            />
            <input
              type="number"
              placeholder="Enter Age"
              value={age}
              onChange={(e) => setAge(e.target.value)}
              style={styles.input}
            />
            <input
              type="file"
              accept="application/pdf,image/png,image/jpeg,image/webp"
              disabled={uploading||!!prescriptionId}
              onChange={(e) => {setPrescription(e.target.files[0]);setConsent(false);setUploadMessage("");}}
              style={styles.input}
            />
            <p style={{ color: "red" }}>
              PDF, PNG, JPEG or WebP, up to 5 MiB. Your document is sent to this separate app, encrypted in temporary private storage and not sent to a doctor or payment provider. It may be lost on restart or redeployment; deleted within 24 hours. Use synthetic test documents; do not upload identifying patient records.
            </p>

            <label style={{display:'block',fontSize:'14px'}}><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)} disabled={uploading||!!prescriptionId}/> I have permission to use this document and consent to uploading it to the isolated test service.</label>
            <button type="button" onClick={uploadPrescription} disabled={!prescription||!consent||uploading||!!prescriptionId} style={{...styles.checkoutButton,marginTop:10,width:'100%'}}>{uploading?'Submitting...':prescriptionId?'Prescription submitted':'Submit prescription'}</button>
            {uploadMessage && <p role="status">{uploadMessage}</p>}
            <div style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
              marginTop: '20px'
            }}>
              <div style={{
                backgroundColor: '#f3f4f6',
                padding: '12px',
                borderRadius: '8px',
                marginBottom: '15px',
                fontSize: '15px',
                lineHeight: '1.6',
                border: '1px solid #d1d5db'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Subtotal</span>
                  <span>₹{subtotal.toFixed(2)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>GST (18%)</span>
                  <span>₹{gstAmount.toFixed(2)}</span>
                </div>
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontWeight: 'bold',
                  marginTop: '10px'
                }}>
                  <span>Total</span>
                  <span>₹{totalAmount.toFixed(2)}</span>
                </div>
              </div>
              <RazorpayPayment
                amount={(calculateTotal() * 1.18).toFixed(2)}
                cart={cart.map(({id,quantity})=>({id,quantity}))}
                prescriptionId={prescriptionId}
                onSuccess={handlePaymentSuccess}
                onFailure={handlePaymentFailure}
              />
              <button
                onClick={() => setShowCheckout(false)}
                style={{
                  padding: '12px 24px',
                  backgroundColor: '#ef4444',
                  color: 'white',
                  fontWeight: 'bold',
                  borderRadius: '8px',
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: '16px'
                }}
              >
                Cancel
              </button>
      </div>

          </div>
        </div>
      )}
    </div>
  );
};

const styles = {
  container: {
    marginTop:"70px",
    padding: "20px",
    backgroundColor: "#e7e7ee",
    minHeight: "100vh",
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
  medicineList: {
    display: "flex",
    flexWrap: "wrap",
    gap: "20px",
    justifyContent: "center",
  },
  image: {
    width: "100%",
    height: "120px",
    objectFit: "cover",
    borderRadius: "5px",
  },
  button: {
    marginTop: "10px",
    padding: "8px 12px",
    backgroundColor: "green",
    color: "white",
    border: "none",
    borderRadius: "4px",
    cursor: "pointer",
  },
  checkoutButton: {
    marginTop: "20px",
    padding: "10px 20px",
    backgroundColor: "#28a745",
    color: "white",
    border: "none",
    borderRadius: "4px",
    cursor: "pointer",
  },
  input: {
    display: "block",
    width: "100%",
    padding: "8px",
    marginBottom: "10px",
    borderRadius: "4px",
    border: "1px solid #ccc",
  }
};

export default BuyMedicine;
