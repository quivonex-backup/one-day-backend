import { useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router";
import authService from "../../services/authService";
import axios from "axios";
export default function RegisterVerify() {
  const [params] = useSearchParams();
  const [email, setEmail] = useState(params.get("email") || "");
  const [otp, setOtp] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [verified, setVerified] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const result = await authService.verifyEmail({ email, otp });
      if (result.success === false) throw new Error(result.message);
      setVerified(true);
      setMessage(result.message || "Email verified. You can now log in.");
    } catch (error) {
      setMessage(
        axios.isAxiosError(error)
          ? error.response?.data?.message ||
              "Verification failed. Check your OTP."
          : error instanceof Error
            ? error.message
            : "Verification failed.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="mx-auto my-8 max-w-md rounded-2xl border bg-white p-6">
      <h1 className="text-2xl font-bold">Verify your email</h1>
      <form onSubmit={submit} className="mt-5 space-y-4">
        <label className="block">
          Email
          <input
            aria-label="Email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 w-full rounded-xl border p-3"
          />
        </label>
        <label className="block">
          Verification code
          <input
            aria-label="Verification code"
            required
            pattern="[0-9]{6}"
            maxLength={6}
            value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
            className="mt-1 w-full rounded-xl border p-3"
          />
        </label>
        <button
          disabled={busy || verified}
          className="rounded-xl bg-blue-600 px-5 py-3 text-white disabled:opacity-50"
        >
          {busy ? "Verifying..." : "Verify Email"}
        </button>
      </form>
      {message && (
        <p role="status" className="mt-4">
          {message}
        </p>
      )}
      {verified && (
        <Link className="mt-4 block text-blue-700 underline" to="/login">
          Continue to Login
        </Link>
      )}
    </section>
  );
}
