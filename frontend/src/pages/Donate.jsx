import React, { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../utils/api';
import { 
  Gift, Calendar, AlertTriangle, ArrowRight, ClipboardList, 
  Weight, Clock, MapPin, Sparkles, Upload, Zap, Flame, CheckCircle2, Users, TrendingDown, Utensils, X, LocateFixed, Loader2, XCircle, RefreshCw 
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import PickupLocationMap from '../components/PickupLocationMap';
import { initializeExclusiveRouting } from '../utils/routingConfig';
import { db } from '../lib/firebase';
import { collection, getDocs } from 'firebase/firestore';

export default function Donate() {
  const { user } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [title, setTitle] = useState('');
  const [eventType, setEventType] = useState('Wedding');
  const [expectedGuests, setExpectedGuests] = useState('');
  const [foodPrepared, setFoodPrepared] = useState('');
  const [quantity, setQuantity] = useState('');
  const [freshnessWindow, setFreshnessWindow] = useState('4');
  const [pickupAddress, setPickupAddress] = useState(user?.address || '');
  const [description, setDescription] = useState('');
  const fileInputRef = useRef(null);
  const [photo, setPhoto] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [isAnalyzingPhoto, setIsAnalyzingPhoto] = useState(false);
  const [analysisStep, setAnalysisStep] = useState(0);
  const [aiFreshnessData, setAiFreshnessData] = useState(null);
  const [aiFreshnessError, setAiFreshnessError] = useState('');
  const [invalidFileError, setInvalidFileError] = useState('');

  const [selectedCoords, setSelectedCoords] = useState(null); // { lat, lng }
  const [loading, setLoading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState('');
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [ngoUsers, setNgoUsers] = useState([]);

  const [errors, setErrors] = useState({
    title: '',
    quantity: '',
    freshnessWindow: '',
    pickupAddress: '',
  });

  const validateField = (name, value) => {
    let errMsg = '';
    if (name === 'title') {
      if (!value.trim()) errMsg = 'Function title is required';
    } else if (name === 'quantity') {
      const q = parseInt(value, 10);
      if (isNaN(q) || q <= 0) errMsg = 'Quantity must be a positive number';
      else if (foodPrepared) {
        const prepared = parseInt(foodPrepared, 10);
        if (!isNaN(prepared) && q > prepared) {
          errMsg = 'Quantity cannot exceed food prepared';
        }
      }
    } else if (name === 'freshnessWindow') {
      const hours = parseFloat(value);
      if (isNaN(hours) || hours <= 0) errMsg = 'Freshness window must be a positive number';
    } else if (name === 'pickupAddress') {
      if (!value.trim()) errMsg = 'Pickup address is required';
    }
    setErrors(prev => ({ ...prev, [name]: errMsg }));
    return errMsg === '';
  };

  // Auto-sync quantity with predicted surplus
  React.useEffect(() => {
    const prepared = parseInt(foodPrepared, 10);
    const guests = parseInt(expectedGuests, 10);
    if (!isNaN(prepared) && !isNaN(guests)) {
      const s = Math.max(0, prepared - guests);
      setQuantity(s.toString());
    }
  }, [foodPrepared, expectedGuests]);

  React.useEffect(() => {
    async function fetchNgoProfiles() {
      try {
        console.log('[NGO QUERY] Querying real Firestore users collection for active NGO profiles...');
        let allUsers = [];
        if (db) {
          const snap = await getDocs(collection(db, 'users'));
          allUsers = snap.docs.map(doc => ({ id: doc.id, _id: doc.id, ...doc.data() }));
        } else {
          const res = await api.get('/admin/users');
          allUsers = Array.isArray(res.data) ? res.data : (res.data?.users || []);
        }

        const ngos = allUsers.filter(u => {
          if (!u) return false;
          const role = String(u.role || '').toLowerCase().trim();
          return (role === 'charity' || role === 'ngo');
        });

        console.log(`[NGO QUERY] total NGO documents = ${ngos.length}`);
        ngos.forEach(ngo => {
          const rawLat = ngo.latitude ?? ngo.lat ?? ngo.location?.latitude ?? ngo.location?.lat;
          const rawLng = ngo.longitude ?? ngo.lng ?? ngo.location?.longitude ?? ngo.location?.lng;
          console.log('[NGO]', { name: ngo.name || ngo.organization || ngo.displayName, uid: ngo.id || ngo._id || ngo.uid, lat: rawLat, lng: rawLng });
        });

        setNgoUsers(allUsers);
      } catch (err) {
        console.warn('[NGO QUERY WARN] Failed to query Firestore users for live recommendation:', err);
      }
    }
    fetchNgoProfiles();
  }, []);

  const eventTypes = [
    { value: 'Wedding', label: 'Wedding' },
    { value: 'Catering', label: 'Corporate Catering' },
    { value: 'Restaurant', label: 'Restaurant / Cafe' },
    { value: 'Party', label: 'Private Celebration' },
    { value: 'Other', label: 'Other Gatherings' }
  ];

  const [isFetchingLocation, setIsFetchingLocation] = useState(false);

  const handleFetchLiveLocation = () => {
    if (!navigator.geolocation) {
      addToast('Geolocation is not supported by your browser.', 'error');
      return;
    }

    setIsFetchingLocation(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;

        console.log('[LOCATION]', { latitude: lat, longitude: lng });
        setSelectedCoords({ lat, lng });

        let resolvedAddress = `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
        try {
          const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`, {
            headers: { 'Accept-Language': 'en' }
          });
          const data = await res.json();
          if (data && data.display_name) {
            resolvedAddress = data.display_name;
          }
        } catch (err) {
          console.warn('Reverse geocoding error:', err);
        }

        setPickupAddress(resolvedAddress);
        validateField('pickupAddress', resolvedAddress);
        setIsFetchingLocation(false);
        addToast('Live location fetched successfully!', 'success');
      },
      (err) => {
        setIsFetchingLocation(false);
        console.error('Error fetching live location:', err);
        addToast('Unable to access location. Please enable location permissions.', 'error');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const handleLocationSelect = (lat, lng, address) => {
    console.log('[MAP LOCATION]', { latitude: lat, longitude: lng });
    setSelectedCoords({ lat, lng });
    setPickupAddress(address);
    validateField('pickupAddress', address);
  };

  const analyzePhoto = async (fileToAnalyze) => {
    if (!fileToAnalyze) return;
    setIsAnalyzingPhoto(true);
    setAnalysisStep(1); // 1: Image uploaded & checking food content
    setAiFreshnessError('');
    setAiFreshnessData(null);

    const t1 = setTimeout(() => setAnalysisStep(2), 350); // 2: Identifying food
    const t2 = setTimeout(() => setAnalysisStep(3), 700); // 3: Analyzing freshness

    try {
      console.log('[AI Freshness Flow] Initiating AI analysis for file:', fileToAnalyze.name, fileToAnalyze.type, fileToAnalyze.size, 'bytes');
      const res = await api.analyzeFreshness(fileToAnalyze);
      clearTimeout(t1);
      clearTimeout(t2);
      setAnalysisStep(4); // 4: Complete

      const data = res.data;

      // Structured Response Validation
      if (!data || typeof data.isFood !== 'boolean' || typeof data.confidence !== 'number') {
        throw new Error('Freshness analysis returned invalid data structure. Please try again.');
      }

      console.log('[AI Freshness Flow] Analysis successful:', data);
      setAiFreshnessData(data);

      if (!data.isFood) {
        addToast('Not a Food Image — Please upload a clear photo of food.', 'warning');
      } else if (data.freshnessStatus === 'Uncertain') {
        addToast('AI Scan: Unable to determine — Please upload a clearer photo.', 'warning');
      } else if (['Spoiled', 'Possibly Spoiled'].includes(data.freshnessStatus)) {
        addToast(`AI Scan: ${data.foodItem || 'Food'} (${data.freshnessStatus}) — Do not redistribute based solely on visual result.`, 'error');
      } else {
        addToast(`AI Scan Complete: ${data.foodItem || 'Food'} (${data.freshnessStatus || 'Analyzed'})!`, 'success');
      }
    } catch (err) {
      clearTimeout(t1);
      clearTimeout(t2);
      console.error('[AI Freshness Flow] AI Freshness analysis failed completely:', err);
      const msg = err.message || 'Freshness analysis unavailable. Please try again.';
      setAiFreshnessError(msg);
      addToast(msg, 'error');
    } finally {
      setIsAnalyzingPhoto(false);
    }
  };

  const handlePhotoUpload = (e) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];

      // Validate MIME type
      const validTypes = ['image/jpeg', 'image/png', 'image/webp'];
      if (!file.type || !validTypes.includes(file.type.toLowerCase()) || file.size === 0) {
        setInvalidFileError('Please upload a JPG, PNG, or WEBP food image.');
        addToast('Invalid File: Please upload a JPG, PNG, or WEBP food image.', 'warning');
        if (e.target) e.target.value = '';
        return;
      }

      setInvalidFileError('');
      if (photoPreview) {
        URL.revokeObjectURL(photoPreview);
      }

      setPhoto(file);
      setPhotoPreview(URL.createObjectURL(file));
      setAiFreshnessData(null);
      setAiFreshnessError('');
      setAnalysisStep(0);
      analyzePhoto(file);
    }
  };

  const handleClearPhoto = () => {
    if (photoPreview) {
      URL.revokeObjectURL(photoPreview);
    }
    setPhoto(null);
    setPhotoPreview(null);
    setAiFreshnessData(null);
    setAiFreshnessError('');
    setInvalidFileError('');
    setAnalysisStep(0);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleUploadAnotherImage = () => {
    handleClearPhoto();
    setTimeout(() => {
      if (fileInputRef.current) {
        fileInputRef.current.click();
      }
    }, 50);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    // Requirements Validation: Prevent submission if no location coordinates are set
    if (!selectedCoords) {
      setError('Please click on the map in the right panel to set your pickup location.');
      addToast('Please pin your pickup location on the map.', 'warning');
      return;
    }

    // Validate fields before submitting
    const isTitleValid = validateField('title', title);
    const isQtyValid = validateField('quantity', quantity);
    const isWindowValid = validateField('freshnessWindow', freshnessWindow);
    const isAddrValid = validateField('pickupAddress', pickupAddress);

    if (!isTitleValid || !isQtyValid || !isWindowValid || !isAddrValid) {
      setError('Please resolve all validation errors before submitting.');
      addToast('Please correct the highlighted fields.', 'error');
      return;
    }

    const prepared = parseInt(foodPrepared, 10);
    const guests = parseInt(expectedGuests, 10);
    const surplus = (!isNaN(prepared) && !isNaN(guests)) ? Math.max(0, prepared - guests) : null;

    if (!selectedCoords || isNaN(Number(selectedCoords.lat)) || isNaN(Number(selectedCoords.lng))) {
      setError('Please select your pickup location on the map to find a nearby NGO.');
      addToast('Please select your pickup location on the map to find a nearby NGO.', 'warning');
      return;
    }

    if (!isNaN(prepared) && parseInt(quantity, 10) > prepared) {
      setError('Available quantity cannot be greater than the total food prepared.');
      addToast('Quantity cannot exceed food prepared.', 'error');
      return;
    }

    setLoading(true);

    // Convert freshness hours into UTC expiry datetime string
    const hours = parseFloat(freshnessWindow) || 4;
    const expiryTime = new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();

    // Map friendly event type to backend categories
    let foodType = 'prepared';
    if (eventType === 'Bakery') foodType = 'bakery';
    if (eventType === 'Other') foodType = 'pantry';

    // Build storage description combining details
    const fullDescription = `${description ? description + '. ' : ''}Expected guests: ${expectedGuests || 'N/A'}. Food prepared: ${foodPrepared || 'N/A'}. Freshness window: ${hours} hours.`;

    console.log('[DIAGNOSTIC 1] submit started', { title, foodType, hasPhoto: !!photo });

    try {
      let imageUrl = '';
      if (photo) {
        setUploadStatus('Uploading food image...');
        try {
          const uploadRes = await api.uploadImage(photo, 'food-donations');
          console.log('[DIAGNOSTIC 7.1] uploadRes received in Donate.jsx:', uploadRes);
          imageUrl = uploadRes?.data?.url || uploadRes?.url || '';
          if (!imageUrl) {
            throw new Error('Upload completed but no download URL returned.');
          }
        } catch (uploadErr) {
          console.error('[DIAGNOSTIC UPLOAD FAIL] Image upload error:', uploadErr);
          const uploadMsg = uploadErr.message || 'Food image upload failed. Please try again.';
          setError(uploadMsg);
          addToast(uploadMsg, 'error');
          return;
        }
      }
      setUploadStatus('Saving donation record...');

      console.log('[DIAGNOSTIC 8] POST /api/donations started', { imageUrl });
      const postRes = await api.post('/donations', {
        title: title.trim(),
        description: fullDescription,
        foodType,
        quantity: String(quantity),
        predictedSurplus: surplus !== null ? surplus.toString() : '0',
        expiryTime,
        pickupAddress: pickupAddress.trim(),
        imageUrl: imageUrl || '',
        latitude: selectedCoords.lat,
        longitude: selectedCoords.lng,
        status: 'Pending',
        donorId: user?.uid || user?._id || user?.id || '',
        donorName: user?.name || user?.email || 'Anonymous Donor',
        donorEmail: user?.email || '',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });

      console.log('[DIAGNOSTIC 9] POST /api/donations completed', postRes);
      console.log('[DIAGNOSTIC 10] Firestore donation created:', postRes?.data?.id || postRes?.data?._id);

      addToast('Donation broadcast dispatched successfully! NGOs notified.', 'success');
      setSuccessMsg('Surplus broadcast dispatched successfully! Notifying nearby NGO networks.');

      // Clear input fields for clean state
      setTitle('');
      setExpectedGuests('');
      setFoodPrepared('');
      setQuantity('');
      setDescription('');
      setPhoto(null);
      setPhotoPreview(null);

      console.log('[DIAGNOSTIC 11] submit completed');
      setTimeout(() => navigate('/donation-success'), 1000);
    } catch (err) {
      console.error('[DIAGNOSTIC SUBMIT FAIL] Donation creation error:', err);
      const msg = err.response?.data?.message || err.message || 'Failed to submit donation. Database could be offline.';
      setError(msg);
      addToast(msg, 'error');
    } finally {
      setLoading(false);
      setUploadStatus('');
    }
  };

  return (
    <div className="flex-1 bg-[#F8FAFC] py-10 px-4 sm:px-6 md:px-8 max-w-7xl mx-auto w-full flex flex-col gap-8 text-slate-800">
      
      {/* Page Header */}
      <div className="flex flex-col gap-1 text-center md:text-left">
        <div className="flex items-center justify-center md:justify-start gap-1.5 text-xs font-bold text-[#059669] uppercase tracking-wider">
          <Sparkles size={14} className="text-[#059669]" />
          AI-Powered Redistribution
        </div>
        <h1 className="text-4xl font-extrabold text-slate-900 tracking-tight mt-1">
          Broadcast Your <span className="text-[#059669]">Abundance</span>
        </h1>
        <p className="text-slate-500 text-sm max-w-2xl mt-1">
          Fill the form below and pin your location. NGOs near you get notified instantly.
        </p>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-100 text-red-650 text-sm flex items-start gap-2.5">
          <AlertTriangle size={18} className="flex-shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-100 text-emerald-700 text-sm flex items-start gap-2.5">
          <CheckCircle2 size={18} className="flex-shrink-0 mt-0.5" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Main Two Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left Form Column */}
        <form onSubmit={handleSubmit} className="lg:col-span-7 bg-white border border-slate-100 p-8 rounded-[32px] shadow-sm flex flex-col gap-6">
          
          {/* Function Name */}
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-bold text-slate-700 uppercase tracking-wider pl-1">Function Name *</label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-400 pointer-events-none">
                <ClipboardList size={18} />
              </span>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  validateField('title', e.target.value);
                }}
                className={`w-full bg-slate-50 border rounded-2xl px-4 py-3.5 text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:bg-white transition-all duration-200 pl-11 text-sm ${
                  errors.title ? 'border-red-300 focus:ring-red-400 focus:border-red-400' : 'border-slate-200 focus:ring-emerald-500'
                }`}
                placeholder="e.g. Grand Wedding Reception"
                disabled={loading}
              />
            </div>
            {errors.title && <span className="text-xs font-semibold text-red-500 pl-1">{errors.title}</span>}
          </div>

          {/* Event Type & Expected Guests */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider pl-1">Event Type</label>
              <select
                value={eventType}
                onChange={(e) => setEventType(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3.5 text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white transition-all duration-200 text-sm"
                disabled={loading}
              >
                {eventTypes.map((type) => (
                  <option key={type.value} value={type.value}>
                    {type.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider pl-1">Expected Guests</label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-400 pointer-events-none">
                  <Users size={18} />
                </span>
                <input
                  type="number"
                  value={expectedGuests}
                  onChange={(e) => setExpectedGuests(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3.5 text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white transition-all duration-200 pl-11 text-sm"
                  placeholder="e.g. 200"
                  disabled={loading}
                />
              </div>
            </div>
          </div>

          {/* Total Food Prepared & Freshness Window */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider pl-1">Total Food Prepared</label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-400 pointer-events-none">
                  <Utensils size={18} />
                </span>
                <input
                  type="number"
                  value={foodPrepared}
                  onChange={(e) => setFoodPrepared(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3.5 text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white transition-all duration-200 pl-11 text-sm"
                  placeholder="Total meals cooked (optional)"
                  disabled={loading}
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider pl-1">Available Quantity (Donation) *</label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-400 pointer-events-none">
                  <Weight size={18} />
                </span>
                <input
                  type="number"
                  required
                  value={quantity}
                  onChange={(e) => {
                    setQuantity(e.target.value);
                    validateField('quantity', e.target.value);
                  }}
                  className={`w-full bg-slate-50 border rounded-2xl px-4 py-3.5 text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:bg-white transition-all duration-200 pl-11 text-sm ${
                    errors.quantity ? 'border-red-300 focus:ring-red-400 focus:border-red-400' : 'border-slate-200 focus:ring-emerald-500'
                  }`}
                  placeholder="Meals you are donating"
                  disabled={loading}
                />
              </div>
              {errors.quantity && <span className="text-xs font-semibold text-red-500 pl-1">{errors.quantity}</span>}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider pl-1">Freshness Window (hrs) *</label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-400 pointer-events-none">
                  <Clock size={18} />
                </span>
                <input
                  type="number"
                  required
                  value={freshnessWindow}
                  onChange={(e) => {
                    setFreshnessWindow(e.target.value);
                    validateField('freshnessWindow', e.target.value);
                  }}
                  className={`w-full bg-slate-50 border rounded-2xl px-4 py-3.5 text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:bg-white transition-all duration-200 pl-11 text-sm ${
                    errors.freshnessWindow ? 'border-red-300 focus:ring-red-400 focus:border-red-400' : 'border-slate-200 focus:ring-emerald-500'
                  }`}
                  placeholder="4"
                  disabled={loading}
                />
              </div>
              {errors.freshnessWindow && <span className="text-xs font-semibold text-red-500 pl-1">{errors.freshnessWindow}</span>}
            </div>
          </div>

          {/* ── AI Surplus Prediction & Logistics Assessment ── */}
          {(() => {
            const prepared = parseInt(foodPrepared, 10);
            const guests   = parseInt(expectedGuests, 10);
            const qty      = parseInt(quantity, 10);
            const hrs      = parseFloat(freshnessWindow) || 4;

            const hasEnoughData = !isNaN(qty) && qty > 0;
            const calculatedSurplus = (!isNaN(prepared) && !isNaN(guests)) ? Math.max(0, prepared - guests) : qty;

            if (!hasEnoughData && (isNaN(prepared) || isNaN(guests))) {
              return (
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-slate-400 text-xs font-medium text-center">
                  Prediction unavailable until sufficient data is available.
                </div>
              );
            }

            const pickupTime = `Within next ${hrs} hours`;
            const freshnessAssessment = aiFreshnessData
              ? `${aiFreshnessData.score} Fresh (${aiFreshnessData.rating})`
              : (hrs >= 6 ? 'High Freshness (Optimal)' : hrs >= 3 ? 'Moderate Freshness' : 'Priority (Expiring Soon)');
            const currentLat = selectedCoords ? selectedCoords.lat : 17.4129;
            const currentLng = selectedCoords ? selectedCoords.lng : 78.4452;
            const currentFoodType = eventType === 'Bakery' ? 'bakery' : (eventType === 'Other' ? 'pantry' : 'prepared');

            const computedRouting = initializeExclusiveRouting({
              latitude: currentLat,
              longitude: currentLng,
              foodType: currentFoodType
            }, ngoUsers);

            const isExclusiveAvailable = computedRouting.routingStage === 'EXCLUSIVE';
            const ngoName = computedRouting.recommendedNgoName || 'No nearby NGO available';
            const matchScore = computedRouting.matchScore || 0;
            const distKm = computedRouting.distanceKm;

            return (
              <div className="flex flex-col gap-3 animate-fadeIn">
                <div className="rounded-2xl border-2 border-emerald-200 bg-gradient-to-br from-emerald-50 to-teal-50/60 p-5 flex flex-col gap-3 shadow-sm">
                  <div className="flex items-center gap-2">
                    <Sparkles size={14} className="text-[#059669]" />
                    <span className="text-[10px] font-extrabold text-[#059669] uppercase tracking-widest">AI Prediction Card</span>
                    <span className="ml-auto text-[9px] font-bold bg-[#059669] text-white px-2 py-0.5 rounded-full">Calculated</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="bg-white rounded-xl p-3 border border-emerald-100 shadow-sm">
                      <span className="text-[9px] font-bold text-slate-400 uppercase block">Estimated Surplus</span>
                      <span className="text-xl font-extrabold text-[#059669]">{calculatedSurplus || qty || 0} meals</span>
                      <span className="text-[9px] text-slate-500 block">ready for distribution</span>
                    </div>
                    <div className="bg-white rounded-xl p-3 border border-emerald-100 shadow-sm">
                      <span className="text-[9px] font-bold text-slate-400 uppercase block">Suggested Pickup Time</span>
                      <span className="text-xl font-extrabold text-slate-800">{pickupTime}</span>
                      <span className="text-[9px] text-slate-500 block">recommended dispatch</span>
                    </div>
                    <div className="bg-white rounded-xl p-3 border border-emerald-100 shadow-sm">
                      <span className="text-[9px] font-bold text-slate-400 uppercase block">Freshness Assessment</span>
                      <span className="text-xl font-extrabold text-amber-700">{freshnessAssessment}</span>
                      <span className="text-[9px] text-slate-500 block">food shelf life</span>
                    </div>
                    <div className="bg-white rounded-xl p-3 border border-emerald-100 shadow-sm">
                      <span className="text-[9px] font-bold text-slate-400 uppercase block">Recommended NGO</span>
                      {!selectedCoords ? (
                        <>
                          <span className="text-base font-extrabold text-slate-600 truncate block">Select pickup location to find nearby NGO</span>
                          <span className="text-[9px] text-slate-500 block font-medium">Pin location on map or use live location</span>
                        </>
                      ) : isExclusiveAvailable ? (
                        <>
                          <span className="text-base font-extrabold text-blue-600 truncate block">{ngoName}</span>
                          <span className="text-[10px] font-extrabold text-[#059669] block">
                            {matchScore}% Match • Distance: {distKm} km
                          </span>
                          <span className="text-[9px] text-slate-500 block">exclusive 10-min initial routing opportunity</span>
                        </>
                      ) : (
                        <>
                          <span className="text-base font-extrabold text-amber-600 truncate block">No nearby NGO available</span>
                          <span className="text-[9px] text-slate-500 block font-medium">Will open to all eligible partners</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Pickup Area Name / Reverse Geocoded Address */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between pl-1">
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">Pickup Area Address *</label>
              <button
                type="button"
                onClick={handleFetchLiveLocation}
                disabled={isFetchingLocation || loading}
                className="text-xs font-bold text-[#059669] hover:text-[#047857] flex items-center gap-1 transition-colors disabled:opacity-50"
              >
                {isFetchingLocation ? <Loader2 size={13} className="animate-spin" /> : <LocateFixed size={13} />}
                <span>{isFetchingLocation ? 'Detecting Live Location...' : 'Use Live Location'}</span>
              </button>
            </div>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-400 pointer-events-none">
                <MapPin size={18} />
              </span>
              <input
                type="text"
                required
                value={pickupAddress}
                onChange={(e) => {
                  setPickupAddress(e.target.value);
                  validateField('pickupAddress', e.target.value);
                }}
                className={`w-full bg-slate-50 border rounded-2xl px-4 py-3.5 text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:bg-white transition-all duration-200 pl-11 pr-36 text-sm truncate ${
                  errors.pickupAddress ? 'border-red-300 focus:ring-red-400 focus:border-red-400' : 'border-slate-200 focus:ring-emerald-500'
                }`}
                placeholder="Where can the charity pick up this food?"
                disabled={loading}
              />
              <button
                type="button"
                onClick={handleFetchLiveLocation}
                disabled={isFetchingLocation || loading}
                title="Detect & fill my current live location"
                className="absolute inset-y-1.5 right-1.5 px-3 flex items-center gap-1.5 bg-emerald-50 hover:bg-emerald-100 text-[#059669] font-bold text-xs rounded-xl border border-emerald-200 shadow-2xs transition-all duration-200 disabled:opacity-50 cursor-pointer"
              >
                {isFetchingLocation ? (
                  <Loader2 size={14} className="animate-spin text-[#059669]" />
                ) : (
                  <LocateFixed size={15} className="text-[#059669]" />
                )}
                <span>Live Location</span>
              </button>
            </div>
            {errors.pickupAddress && <span className="text-xs font-semibold text-red-500 pl-1">{errors.pickupAddress}</span>}
            <p className="text-[10px] text-slate-400 pl-1 font-medium">Click the live location button or tap on the map to pin your exact pickup address.</p>
          </div>

          {/* Upload Food Photo */}
          <div className="flex flex-col gap-2">
            <label className="text-xs font-bold text-slate-700 uppercase tracking-wider pl-1">Upload Food Photo</label>
            {!photoPreview ? (
              <div className="flex flex-col gap-2">
                <label className="border-2 border-dashed border-slate-200 hover:border-emerald-500 rounded-2xl p-6 flex flex-col items-center justify-center gap-2 text-center cursor-pointer transition bg-slate-50/50 hover:bg-emerald-50/5 duration-250">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                  <div className="w-12 h-12 bg-emerald-50 text-[#059669] rounded-full flex items-center justify-center">
                    <Upload size={22} />
                  </div>
                  <span className="font-bold text-sm text-slate-700">Upload Food Photo</span>
                  <span className="text-xs text-slate-400">Accepts JPG, PNG, WEBP</span>
                </label>
                {invalidFileError && (
                  <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col gap-2 text-amber-900 animate-fadeIn">
                    <div className="flex items-center gap-2 font-black text-xs">
                      <AlertTriangle size={16} className="text-amber-600 flex-shrink-0" />
                      <span>Invalid Image File</span>
                    </div>
                    <p className="text-xs font-medium text-slate-700">{invalidFileError}</p>
                    <button
                      type="button"
                      onClick={handleUploadAnotherImage}
                      className="self-start mt-1 bg-amber-100 hover:bg-amber-200 text-amber-900 text-xs font-bold px-3 py-1.5 rounded-xl transition flex items-center gap-1.5 cursor-pointer"
                    >
                      <Upload size={13} /> Select Valid Image
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                <div className="relative rounded-2xl overflow-hidden border border-slate-200 w-full max-w-xs h-40 group bg-slate-50 flex items-center justify-center">
                  <img src={photoPreview} alt="Food Upload Preview" className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={handleClearPhoto}
                    className="absolute top-2 right-2 bg-red-600 hover:bg-red-700 text-white p-1.5 rounded-xl shadow-md transition duration-200 cursor-pointer"
                  >
                    <X size={14} />
                  </button>
                  {isAnalyzingPhoto ? (
                    <div className="absolute bottom-0 inset-x-0 bg-emerald-950/80 backdrop-blur-sm text-white py-1.5 px-3 text-[10px] font-bold text-center flex items-center justify-center gap-1.5 animate-pulse">
                      <Loader2 size={13} className="animate-spin text-emerald-300" />
                      <span>Analyzing food image with AI...</span>
                    </div>
                  ) : aiFreshnessError ? (
                    <div className="absolute bottom-0 inset-x-0 bg-red-950/80 backdrop-blur-sm text-white py-1.5 px-3 text-[10px] font-bold text-center flex items-center justify-center gap-1.5">
                      <XCircle size={13} className="text-red-400" />
                      <span>AI Analysis Failed</span>
                    </div>
                  ) : aiFreshnessData ? (
                    <div className="absolute bottom-0 inset-x-0 bg-slate-900/60 backdrop-blur-sm text-white py-1.5 px-3 text-[10px] font-bold text-center flex items-center justify-center gap-1">
                      <Sparkles size={12} className="text-emerald-400" />
                      <span>Visual Image Analyzed by AI</span>
                    </div>
                  ) : (
                    <div className="absolute bottom-0 inset-x-0 bg-slate-900/60 backdrop-blur-sm text-white py-1.5 px-3 text-[10px] font-bold text-center flex items-center justify-center gap-1">
                      <span>Image Ready for Analysis</span>
                    </div>
                  )}
                </div>

                {/* AI Visual Freshness Analysis Result Card */}
                {isAnalyzingPhoto ? (
                  <div className="p-4 rounded-2xl bg-emerald-50/90 border border-emerald-200 flex flex-col gap-2.5 animate-fadeIn">
                    <div className="flex items-center gap-2 text-xs font-extrabold text-[#059669]">
                      <Loader2 size={16} className="animate-spin text-[#059669]" />
                      <span>Analyzing food image with AI...</span>
                    </div>
                    <div className="flex flex-col gap-1.5 pl-1 text-[11px]">
                      <div className="flex items-center gap-2 font-bold text-emerald-700">
                        <span>✓</span> <span>Image uploaded & prepared</span>
                      </div>
                      <div className={`flex items-center gap-2 font-bold ${analysisStep >= 2 ? 'text-emerald-700' : 'text-slate-500'}`}>
                        <span>{analysisStep >= 2 ? '✓' : '⟳'}</span> <span>Checking whether image contains food</span>
                      </div>
                      <div className={`flex items-center gap-2 font-bold ${analysisStep >= 3 ? 'text-emerald-700' : analysisStep === 2 ? 'text-emerald-600 animate-pulse' : 'text-slate-400'}`}>
                        <span>{analysisStep >= 3 ? '✓' : analysisStep === 2 ? '⟳' : '○'}</span> <span>Identifying food</span>
                      </div>
                      <div className={`flex items-center gap-2 font-bold ${analysisStep >= 4 ? 'text-emerald-700' : analysisStep === 3 ? 'text-emerald-600 animate-pulse' : 'text-slate-400'}`}>
                        <span>{analysisStep >= 4 ? '✓' : '○'}</span> <span>Analyzing freshness</span>
                      </div>
                    </div>
                  </div>
                ) : aiFreshnessError ? (
                  <div className="p-4 rounded-2xl bg-red-50 border border-red-200 flex flex-col gap-3 text-red-700 animate-fadeIn">
                    <div className="flex items-center gap-2 text-xs font-bold">
                      <AlertTriangle size={18} className="text-red-500 flex-shrink-0" />
                      <span className="font-black text-sm">AI Analysis Unavailable</span>
                    </div>
                    <p className="text-xs font-semibold text-slate-700">
                      {aiFreshnessError || "We couldn't analyze this image right now. Please try again."}
                    </p>
                    <div className="flex items-center gap-2 mt-1">
                      <button
                        type="button"
                        onClick={() => photo && analyzePhoto(photo)}
                        className="bg-red-600 hover:bg-red-700 text-white text-xs font-bold px-4 py-2 rounded-xl transition shadow-xs cursor-pointer flex items-center gap-1.5"
                      >
                        <RefreshCw size={13} /> Retry Analysis
                      </button>
                      <button
                        type="button"
                        onClick={handleUploadAnotherImage}
                        className="bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-bold px-4 py-2 rounded-xl transition cursor-pointer flex items-center gap-1.5"
                      >
                        <Upload size={13} /> Upload Another Image
                      </button>
                    </div>
                  </div>
                ) : aiFreshnessData ? (
                  !aiFreshnessData.isFood ? (
                    /* NON-FOOD CARD */
                    <div className="p-5 rounded-2xl bg-red-50/90 border border-red-200 flex flex-col gap-3 shadow-2xs animate-fadeIn">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-sm font-black text-red-700">
                          <XCircle size={18} className="text-red-600" />
                          Not a Food Image
                        </span>
                        <span className="text-[10px] font-extrabold bg-red-100 text-red-800 px-2.5 py-0.5 rounded-full border border-red-200">
                          Image Type: Non-food
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-slate-700 leading-relaxed">
                        This image does not appear to contain food. Please upload a clear photo of the food you want to analyze.
                      </p>
                      <button
                        type="button"
                        onClick={handleClearPhoto}
                        className="self-start mt-1 bg-white hover:bg-red-50 text-red-700 border border-red-200 font-bold text-xs py-2 px-4 rounded-xl shadow-xs transition cursor-pointer flex items-center gap-1.5"
                      >
                        <Upload size={14} /> Upload Another Image
                      </button>
                    </div>
                  ) : aiFreshnessData.freshnessStatus === 'Uncertain' ? (
                    /* UNCLEAR / UNCERTAIN CARD */
                    <div className="p-5 rounded-2xl bg-amber-50/90 border border-amber-200 flex flex-col gap-3 shadow-2xs animate-fadeIn">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-sm font-black text-amber-800">
                          <AlertTriangle size={18} className="text-amber-600" />
                          Unable to Determine
                        </span>
                        <span className="text-[10px] font-extrabold bg-amber-100 text-amber-900 px-2.5 py-0.5 rounded-full border border-amber-200">
                          Confidence: {aiFreshnessData.confidence}%
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-slate-700 leading-relaxed">
                        Please upload a clear, well-lit photo showing the food.
                      </p>
                      <button
                        type="button"
                        onClick={handleClearPhoto}
                        className="self-start mt-1 bg-white hover:bg-amber-50 text-amber-800 border border-amber-200 font-bold text-xs py-2 px-4 rounded-xl shadow-xs transition cursor-pointer flex items-center gap-1.5"
                      >
                        <Upload size={14} /> Try Another Photo
                      </button>
                    </div>
                  ) : (
                    /* FOOD DETECTED / SPOILAGE DETECTED CARD */
                    <div className={`p-5 rounded-2xl border flex flex-col gap-3 shadow-2xs animate-fadeIn ${
                      ['Spoiled', 'Possibly Spoiled'].includes(aiFreshnessData.freshnessStatus)
                        ? 'bg-red-50/90 border-red-200'
                        : 'bg-gradient-to-r from-emerald-50 to-teal-50/90 border-emerald-200'
                    }`}>
                      <div className="flex items-center justify-between">
                        <span className={`flex items-center gap-1.5 text-xs font-black ${
                          ['Spoiled', 'Possibly Spoiled'].includes(aiFreshnessData.freshnessStatus) ? 'text-red-800' : 'text-[#059669]'
                        }`}>
                          <Sparkles size={16} />
                          AI Food Freshness Analysis
                        </span>
                        <span className={`text-xs font-extrabold px-3 py-1 rounded-full shadow-2xs ${
                          ['Spoiled', 'Possibly Spoiled'].includes(aiFreshnessData.freshnessStatus)
                            ? 'bg-red-600 text-white'
                            : 'bg-[#059669] text-white'
                        }`}>
                          {aiFreshnessData.freshnessStatus} {aiFreshnessData.freshnessScore !== null ? `(${aiFreshnessData.freshnessScore}%)` : ''}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
                        <div className="bg-white/90 p-2.5 rounded-xl border border-slate-100 flex flex-col gap-0.5">
                          <span className="text-[9px] font-bold text-slate-400 uppercase">Food Detected</span>
                          <span className="font-black text-emerald-700">Yes</span>
                        </div>
                        <div className="bg-white/90 p-2.5 rounded-xl border border-slate-100 flex flex-col gap-0.5">
                          <span className="text-[9px] font-bold text-slate-400 uppercase">Food Item</span>
                          <span className="font-black text-slate-900 truncate">{aiFreshnessData.foodItem || 'Rice-based meal'}</span>
                        </div>
                        <div className="bg-white/90 p-2.5 rounded-xl border border-slate-100 flex flex-col gap-0.5">
                          <span className="text-[9px] font-bold text-slate-400 uppercase">Freshness Score</span>
                          <span className="font-black text-slate-900">{aiFreshnessData.freshnessScore !== null ? `${aiFreshnessData.freshnessScore}%` : 'N/A'}</span>
                        </div>
                        <div className="bg-white/90 p-2.5 rounded-xl border border-slate-100 flex flex-col gap-0.5">
                          <span className="text-[9px] font-bold text-slate-400 uppercase">AI Confidence</span>
                          <span className="font-black text-slate-900">{aiFreshnessData.confidence}%</span>
                        </div>
                      </div>

                      {Array.isArray(aiFreshnessData.observations) && aiFreshnessData.observations.length > 0 && (
                        <div className="bg-white/80 p-3 rounded-xl border border-slate-100 flex flex-col gap-1">
                          <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider">Visual Observations</span>
                          <ul className="list-disc pl-4 text-xs font-medium text-slate-700 space-y-0.5">
                            {aiFreshnessData.observations.map((obs, idx) => (
                              <li key={idx}>{obs}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      <div className="flex flex-col gap-0.5 pl-0.5">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Recommendation</span>
                        <p className="text-xs font-semibold text-slate-700 leading-relaxed">{aiFreshnessData.recommendation}</p>
                      </div>

                      <p className="text-[9px] text-slate-400 font-medium border-t border-slate-200/60 pt-2 text-center flex items-center justify-between">
                        <span>Visual AI assessment — Further food-safety inspection recommended.</span>
                        <span className="font-bold text-emerald-800 bg-emerald-100/70 px-2 py-0.5 rounded-md">
                          Engine: {aiFreshnessData.analysisSource || aiFreshnessData.modelVersion || 'Gemini Vision API'}
                        </span>
                      </p>
                    </div>
                  )
                ) : null}
              </div>
            )}
          </div>

          {/* Submit Action */}
          <div className="flex flex-col gap-2 pt-2">
            <button
              type="submit"
              disabled={loading}
              className={`bg-[#059669] hover:bg-[#047857] text-white font-bold py-4 px-6 rounded-2xl transition-all duration-200 flex items-center justify-center gap-2 hover:shadow-lg hover:shadow-emerald-500/10 active:scale-[0.98] w-full ${
                loading ? 'opacity-50 cursor-not-allowed' : ''
              }`}
            >
              {loading ? (
                <div className="flex items-center gap-2">
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                  <span className="text-sm font-bold">{uploadStatus || 'Submitting Surplus Broadcast...'}</span>
                </div>
              ) : (
                <>
                  <Sparkles size={16} />
                  Pin Location & Submit
                  <ArrowRight size={18} />
                </>
              )}
            </button>
            <p className="text-[11px] font-bold text-amber-600 text-center flex items-center justify-center gap-1 mt-1 animate-pulse">
              ⬇️ Click on the map (right panel) to pin your pickup location
            </p>
          </div>

        </form>

        {/* Right Sidebar Column */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          
          {/* Pickup Location Map Card */}
          <div className="bg-white border border-slate-100 p-6 rounded-[32px] shadow-sm flex flex-col gap-4">
            <div>
              <h3 className="font-extrabold text-slate-900 text-base flex items-center gap-1.5">
                <MapPin size={18} className="text-[#059669]" />
                Pickup Location Map
              </h3>
              <p className="text-xs text-slate-400 mt-0.5 pl-5.5">Click anywhere on the map to set your pickup point</p>
            </div>

            {/* Reusable Leaflet Map Component */}
            <PickupLocationMap 
              selectedCoords={selectedCoords}
              onLocationSelect={handleLocationSelect}
            />
          </div>

          {/* Info Card 1: Real-time Matching */}
          <div className="bg-blue-50/70 border border-blue-100 rounded-3xl p-5 flex gap-4">
            <div className="w-10 h-10 rounded-xl bg-blue-100/50 flex items-center justify-center text-blue-600 flex-shrink-0">
              <Zap size={20} />
            </div>
            <div className="flex flex-col gap-1 text-slate-800">
              <h4 className="font-extrabold text-sm text-blue-900">Real-time Matching</h4>
              <p className="text-xs text-blue-755 leading-relaxed">
                Once posted, the system finds the 3 nearest NGOs and sends instant alerts for pickup.
              </p>
            </div>
          </div>

          {/* Info Card 2: Priority Escalation */}
          <div className="bg-amber-50/70 border border-amber-100 rounded-3xl p-5 flex gap-4">
            <div className="w-10 h-10 rounded-xl bg-amber-100/50 flex items-center justify-center text-amber-600 flex-shrink-0">
              <Flame size={20} />
            </div>
            <div className="flex flex-col gap-1 text-slate-800">
              <h4 className="font-extrabold text-sm text-amber-900">Priority Escalation</h4>
              <p className="text-xs text-amber-755 leading-relaxed">
                Donations under 2hrs freshness are auto-boosted to the top of all volunteer feeds.
              </p>
            </div>
          </div>

        </div>

      </div>

    </div>
  );
}
