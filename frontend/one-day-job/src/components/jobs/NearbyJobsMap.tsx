
import { MapContainer, TileLayer, Marker, Popup, Circle } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

type Job = {
  id: number;
  job_title: string;
  job_latitude: number | string;
  job_longitude: number | string;
  distance_km?: number;
};

type Props = {
  latitude: number;
  longitude: number;
  radiusKm: number;
  jobs: Job[];
};

const userIcon = L.divIcon({
  html: '<div style="font-size:30px">📍</div>',
  className: "",
  iconSize: [32, 32],
});

const jobIcon = L.divIcon({
  html: '<div style="font-size:28px">💼</div>',
  className: "",
  iconSize: [32, 32],
});

export default function NearbyJobsMap({
  latitude,
  longitude,
  radiusKm,
  jobs,
}: Props) {
  return (
    <MapContainer
      center={[latitude, longitude]}
      zoom={12}
      scrollWheelZoom={false}
      style={{
        height: "450px",
        width: "100%",
        borderRadius: "16px",
      }}
    >
      <TileLayer
        attribution='&copy; OpenStreetMap contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      <Marker position={[latitude, longitude]} icon={userIcon}>
        <Popup>Your Current Location</Popup>
      </Marker>

      <Circle
        center={[latitude, longitude]}
        radius={radiusKm * 1000}
        pathOptions={{
          color: "#2563eb",
          fillOpacity: 0.06,
        }}
      />

      {jobs.map((job) => {
        const lat = Number(job.job_latitude);
        const lng = Number(job.job_longitude);

        if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
          return null;
        }

        return (
          <Marker key={job.id} position={[lat, lng]} icon={jobIcon}>
            <Popup>
              <strong>{job.job_title}</strong>
              {job.distance_km != null && (
                <p>{job.distance_km} km away</p>
              )}
            </Popup>
          </Marker>
        );
      })}
    </MapContainer>
  );
}
