import React, { useState, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { 
  Navigation, MapPin, Compass, ExternalLink, RefreshCw, 
  Layers, Layers2, ShieldCheck, Phone, UserCheck, AlertTriangle 
} from 'lucide-react';

// Fix Leaflet's default icon paths for Vite/webpack bundlers
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl:       'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl:     'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

// Custom Leaflet Icons for Donor, NGO, Courier, and Nearby Donations
const donorIcon = new L.DivIcon({
  className: 'custom-donor-marker',
  html: `
    <div style="position: relative; display: flex; flex-direction: column; align-items: center;">
      <div style="background-color: #059669; padding: 7px; border-radius: 50%; border: 2px solid white; box-shadow: 0 4px 10px rgba(5,150,105,0.4); color: white;">
        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>
      </div>
      <div style="background-color: #059669; color: white; font-size: 9px; font-weight: 800; padding: 1px 5px; border-radius: 4px; margin-top: 2px; text-transform: uppercase;">DONOR</div>
    </div>
  `,
  iconSize: [36, 46],
  iconAnchor: [18, 46]
});

const ngoIcon = new L.DivIcon({
  className: 'custom-ngo-marker',
  html: `
    <div style="position: relative; display: flex; flex-direction: column; align-items: center;">
      <div style="background-color: #4F46E5; padding: 7px; border-radius: 50%; border: 2px solid white; box-shadow: 0 4px 10px rgba(79,70,229,0.4); color: white;">
        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
      </div>
      <div style="background-color: #4F46E5; color: white; font-size: 9px; font-weight: 800; padding: 1px 5px; border-radius: 4px; margin-top: 2px; text-transform: uppercase;">NGO HQ</div>
    </div>
  `,
  iconSize: [36, 46],
  iconAnchor: [18, 46]
});

const courierLiveIcon = new L.DivIcon({
  className: 'custom-courier-marker',
  html: `
    <div style="position: relative; display: flex; flex-direction: column; align-items: center;">
      <div style="background-color: #F59E0B; padding: 7px; border-radius: 50%; border: 2px solid white; box-shadow: 0 0 15px rgba(245,158,11,0.8); color: white; animation: pulse 1.5s infinite;">
        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polygon points="3 11 22 2 13 21 11 13 3 11"/></svg>
      </div>
      <div style="background-color: #F59E0B; color: white; font-size: 9px; font-weight: 900; padding: 1px 6px; border-radius: 4px; margin-top: 2px;">YOU (LIVE)</div>
    </div>
  `,
  iconSize: [38, 48],
  iconAnchor: [19, 48]
});

const foodNearbyIcon = new L.DivIcon({
  className: 'custom-food-marker',
  html: `
    <div style="position: relative; display: flex; flex-direction: column; align-items: center;">
      <div style="background-color: #10B981; padding: 5px; border-radius: 50%; border: 2px solid white; box-shadow: 0 2px 6px rgba(0,0,0,0.2); color: white;">
        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
      </div>
    </div>
  `,
  iconSize: [24, 24],
  iconAnchor: [12, 12]
});

// Helper component to center map smoothly
function ChangeView({ center }) {
  const map = useMap();
  useEffect(() => {
    if (center && center[0] && center[1]) {
      map.flyTo(center, map.getZoom());
    }
  }, [center, map]);
  return null;
}

// Calculate Haversine distance in KM
function getDistanceKm(lat1, lon1, lat2, lon2) {
  if (!lat1 || !lon1 || !lat2 || !lon2) return null;
  const R = 6371; // Radius of Earth in km
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a = 
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) * 
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return (R * c).toFixed(1);
}

export default function GoogleMapExplorer({ 
  donorLocation = { lat: 17.3850, lng: 78.4867, address: 'Donor Pickup Center' },
  ngoLocation = { lat: 17.4399, lng: 78.4983, address: 'NGO Rescue Hub' },
  nearbyDonations = [],
  onSelectDonation
}) {
  const [liveLocation, setLiveLocation] = useState(null);
  const [trackingActive, setTrackingActive] = useState(false);
  const [mapMode, setMapMode] = useState('interactive'); // 'interactive' or 'google_embed'
  const [watchId, setWatchId] = useState(null);

  // Initialize Realtime Geolocation watchPosition
  useEffect(() => {
    if ('geolocation' in navigator) {
      const id = navigator.geolocation.watchPosition(
        (pos) => {
          setLiveLocation({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            heading: pos.coords.heading || 0,
            speed: pos.coords.speed ? (pos.coords.speed * 3.6).toFixed(1) : 0
          });
          setTrackingActive(true);
        },
        (err) => {
          console.warn('Live location watch warning:', err.message);
          setTrackingActive(false);
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 2000 }
      );
      setWatchId(id);
      return () => {
        if (id !== null) navigator.geolocation.clearWatch(id);
      };
    }
  }, []);

  const donorCoords = [donorLocation.lat || 17.3850, donorLocation.lng || 78.4867];
  const ngoCoords = [ngoLocation.lat || 17.4399, ngoLocation.lng || 78.4983];
  const currentLiveCoords = liveLocation ? [liveLocation.lat, liveLocation.lng] : ngoCoords;

  const distanceKm = getDistanceKm(donorCoords[0], donorCoords[1], ngoCoords[0], ngoCoords[1]);
  const estimatedTimeMins = distanceKm ? Math.round(distanceKm * 2.5) : 15;

  const googleDirectionsUrl = `https://www.google.com/maps/dir/?api=1&origin=${currentLiveCoords[0]},${currentLiveCoords[1]}&destination=${donorCoords[0]},${donorCoords[1]}&travelmode=driving`;
  const googleSearchUrl = `https://www.google.com/maps/search/?api=1&query=${donorCoords[0]},${donorCoords[1]}`;

  return (
    <div className="bg-white border border-slate-100 rounded-[32px] p-6 shadow-sm flex flex-col gap-6">
      
      {/* Header & Mode Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-slate-400 uppercase tracking-widest">
            <Compass className="text-[#059669] animate-spin" size={14} />
            Google Maps & Realtime GPS Engine
          </div>
          <h2 className="text-xl font-extrabold text-slate-900 mt-1">Live Logistics Route & Nearby Food Hub</h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setMapMode('interactive')}
            className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition flex items-center gap-1.5 cursor-pointer ${
              mapMode === 'interactive' 
                ? 'bg-[#059669] text-white shadow-md shadow-emerald-500/10' 
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <Layers size={14} /> Interactive Vector
          </button>

          <button
            onClick={() => setMapMode('google_embed')}
            className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition flex items-center gap-1.5 cursor-pointer ${
              mapMode === 'google_embed' 
                ? 'bg-slate-900 text-white shadow-md' 
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <ExternalLink size={14} /> Google Satellite View
          </button>
        </div>
      </div>

      {/* Map Display Box */}
      <div className="relative w-full h-[400px] rounded-2xl overflow-hidden border border-slate-100 shadow-inner z-10">
        
        {mapMode === 'interactive' ? (
          <MapContainer 
            center={donorCoords} 
            zoom={13} 
            style={{ width: '100%', height: '100%' }}
          >
            <ChangeView center={liveLocation ? currentLiveCoords : donorCoords} />
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />

            {/* Donor Marker */}
            <Marker position={donorCoords} icon={donorIcon}>
              <Popup>
                <div className="p-1 flex flex-col gap-1">
                  <span className="text-[10px] font-extrabold text-emerald-600 uppercase">DONOR LOCATION</span>
                  <span className="text-xs font-extrabold text-slate-900">{donorLocation.address}</span>
                  <span className="text-[10px] text-slate-500 font-mono">{donorCoords[0].toFixed(4)}, {donorCoords[1].toFixed(4)}</span>
                </div>
              </Popup>
            </Marker>

            {/* NGO Marker */}
            <Marker position={ngoCoords} icon={ngoIcon}>
              <Popup>
                <div className="p-1 flex flex-col gap-1">
                  <span className="text-[10px] font-extrabold text-indigo-600 uppercase">NGO HQ & RESCUE HUB</span>
                  <span className="text-xs font-extrabold text-slate-900">{ngoLocation.address}</span>
                  <span className="text-[10px] text-slate-500 font-mono">{ngoCoords[0].toFixed(4)}, {ngoCoords[1].toFixed(4)}</span>
                </div>
              </Popup>
            </Marker>

            {/* Live Courier / User Location Marker */}
            {liveLocation && (
              <Marker position={currentLiveCoords} icon={courierLiveIcon}>
                <Popup>
                  <div className="p-1 flex flex-col gap-1">
                    <span className="text-[10px] font-extrabold text-amber-500 uppercase">LIVE GPS COURIER</span>
                    <span className="text-xs font-extrabold text-slate-900">Moving at {liveLocation.speed} km/h</span>
                    <span className="text-[10px] text-slate-500 font-mono">{liveLocation.lat.toFixed(4)}, {liveLocation.lng.toFixed(4)}</span>
                  </div>
                </Popup>
              </Marker>
            )}

            {/* Nearby Donations Markers */}
            {nearbyDonations.map((d, i) => {
              const lat = d.latitude || (donorCoords[0] + (i * 0.005 - 0.008));
              const lng = d.longitude || (donorCoords[1] + (i * 0.006 - 0.005));
              const dist = getDistanceKm(currentLiveCoords[0], currentLiveCoords[1], lat, lng);

              return (
                <Marker key={d._id || d.id || i} position={[lat, lng]} icon={foodNearbyIcon}>
                  <Popup>
                    <div className="p-1 flex flex-col gap-1.5 min-w-[140px]">
                      <span className="text-[9px] font-bold bg-emerald-50 text-emerald-700 px-1.5 py-0.5 rounded w-max uppercase">{d.foodType || 'Surplus Food'}</span>
                      <span className="text-xs font-bold text-slate-900">{d.title}</span>
                      <span className="text-[10px] text-emerald-600 font-extrabold">{d.quantity} &bull; {dist} km away</span>
                      {onSelectDonation && (
                        <button
                          onClick={() => onSelectDonation(d)}
                          className="mt-1 bg-slate-900 text-white text-[10px] font-bold py-1 px-2 rounded-lg"
                        >
                          View Mission
                        </button>
                      )}
                    </div>
                  </Popup>
                </Marker>
              );
            })}

            {/* Route Polyline */}
            <Polyline 
              positions={[ngoCoords, donorCoords]} 
              color="#059669" 
              dashArray="6, 8" 
              weight={4} 
            />
          </MapContainer>
        ) : (
          <iframe
            title="Google Maps Satellite Embed"
            width="100%"
            height="100%"
            style={{ border: 0 }}
            loading="lazy"
            allowFullScreen
            src={`https://maps.google.com/maps?q=${donorCoords[0]},${donorCoords[1]}&t=k&z=15&output=embed`}
          ></iframe>
        )}

        {/* Live GPS Telemetry Overlay */}
        <div className="absolute top-4 left-4 z-[400] bg-slate-900/90 text-white backdrop-blur px-3.5 py-2 rounded-2xl text-[10px] font-mono shadow-lg flex items-center gap-2.5 border border-white/10">
          <span className={`w-2.5 h-2.5 rounded-full ${trackingActive ? 'bg-emerald-400 animate-ping' : 'bg-amber-400'}`}></span>
          <div className="flex flex-col">
            <span className="font-bold uppercase tracking-wider text-slate-300">
              {trackingActive ? 'Realtime Location Tracking' : 'GPS Signal Searching'}
            </span>
            <span className="text-slate-400">
              {currentLiveCoords[0].toFixed(4)}°, {currentLiveCoords[1].toFixed(4)}°
            </span>
          </div>
        </div>

        {/* Distance & Directions Quick Badge */}
        <div className="absolute bottom-4 right-4 z-[400] bg-white/95 backdrop-blur border border-slate-100 p-3 rounded-2xl text-xs font-extrabold flex items-center gap-4 shadow-xl">
          <div>
            <span className="text-[9px] text-slate-400 block uppercase">Est. Distance</span>
            <span className="text-slate-900 text-sm font-extrabold">{distanceKm ? `${distanceKm} km` : '3.5 km'}</span>
          </div>
          <div className="border-l border-slate-100 pl-4">
            <span className="text-[9px] text-slate-400 block uppercase">Est. Transit</span>
            <span className="text-[#059669] text-sm font-extrabold">~{estimatedTimeMins} mins</span>
          </div>
        </div>

      </div>

      {/* Location Addresses & Action Toolbar */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        <div className="bg-slate-50 border border-slate-100 p-4 rounded-2xl flex items-start gap-3">
          <div className="w-8 h-8 rounded-xl bg-emerald-500 text-white flex items-center justify-center font-extrabold flex-shrink-0">
            A
          </div>
          <div className="flex flex-col min-w-0">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Donor Pickup Location</span>
            <span className="font-extrabold text-slate-900 truncate mt-0.5">{donorLocation.address}</span>
            <span className="text-[10px] text-slate-400 font-mono mt-0.5">{donorCoords[0].toFixed(5)}, {donorCoords[1].toFixed(5)}</span>
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-100 p-4 rounded-2xl flex items-start gap-3">
          <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-extrabold flex-shrink-0">
            B
          </div>
          <div className="flex flex-col min-w-0">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">NGO Rescue Center / Target</span>
            <span className="font-extrabold text-slate-900 truncate mt-0.5">{ngoLocation.address}</span>
            <span className="text-[10px] text-slate-400 font-mono mt-0.5">{ngoCoords[0].toFixed(5)}, {ngoCoords[1].toFixed(5)}</span>
          </div>
        </div>
      </div>

      {/* Google Maps External Directions Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-emerald-50/50 border border-emerald-100 p-4 rounded-2xl">
        <div className="flex items-center gap-2 text-xs font-extrabold text-slate-800">
          <Navigation size={16} className="text-[#059669]" />
          <span>Launch Google Maps turn-by-turn navigation for live courier guidance:</span>
        </div>

        <div className="flex items-center gap-2">
          <a
            href={googleDirectionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="bg-[#059669] hover:bg-[#047857] text-white font-extrabold py-2.5 px-4 rounded-xl text-xs transition shadow-md shadow-emerald-500/10 flex items-center gap-1.5"
          >
            <Navigation size={14} /> Open Google Directions
          </a>

          <a
            href={googleSearchUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="bg-slate-900 hover:bg-slate-800 text-white font-extrabold py-2.5 px-4 rounded-xl text-xs transition flex items-center gap-1.5"
          >
            <ExternalLink size={14} /> View in Google Maps
          </a>
        </div>
      </div>

    </div>
  );
}
