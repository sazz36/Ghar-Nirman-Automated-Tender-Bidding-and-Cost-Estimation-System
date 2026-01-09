import React from "react";
import { useNavigate } from "react-router-dom";
import { GoogleAuthProvider, signInWithPopup, signInWithRedirect } from "firebase/auth";
import { auth, db } from "../Pages/Firebase";
import { doc, setDoc, getDoc } from "firebase/firestore";
import { toast } from "react-toastify";

const SigninWithGoogle = () => {
  const navigate = useNavigate();

  // Function to redirect based on user type
  const redirectBasedOnUserType = (userType) => {
    console.log('Redirecting user type:', userType);
    switch (userType) {
      case 'contractor':
        navigate('/contractor-dashboard');
        break;
      case 'admin':
        navigate('/admin-dashboard');
        break;
      case 'homeowner':
      default:
        navigate('/homeowner-dashboard');
    }
  };

  const handleGoogleSignIn = async () => {
    const provider = new GoogleAuthProvider();

    try {
      // Try popup first
      const result = await signInWithPopup(auth, provider);
      const user = result.user;

      // Check if user exists in Firestore
      const userRef = doc(db, "users", user.uid);
      const userSnap = await getDoc(userRef);

      if (!userSnap.exists()) {
        // If not, create the user in Firestore with homeowner role
        await setDoc(userRef, {
          fullName: user.displayName || "",
          email: user.email,
          userType: "homeowner", // Google sign-in is always for homeowners
          createdAt: new Date(),
        });
      } else {
        // Update existing user to ensure homeowner role for Google sign-in
        await setDoc(userRef, {
          userType: "homeowner", // Force homeowner role for Google sign-in
        }, { merge: true });
      }

      toast.success("Signed in with Google!");
      // Always redirect to homeowner dashboard for Google sign-in
      console.log('✅ Redirecting to homeowner dashboard after Google sign-in');
      navigate('/homeowner-dashboard');
    } catch (error) {
      console.error("Google sign-in error:", error);

      // Handle various popup-related errors and fall back to redirect
      if (
        error?.code === "auth/popup-blocked" ||
        error?.code === "auth/popup-closed-by-user" ||
        error?.code === "auth/cancelled-popup-request" ||
        error?.message?.includes("Cross-Origin-Opener-Policy")
      ) {
        toast.info("Using redirect flow for Google sign-in...");
        try {
          await signInWithRedirect(auth, provider);
          // Redirect will be handled by Login.jsx handleRedirectResult
          return;
        } catch (redirectError) {
          console.error("Google redirect sign-in error:", redirectError);
          toast.error(`Google sign-in failed: ${redirectError.message}`);
          return;
        }
      }

      toast.error(`Google sign-in failed: ${error.message || "Unknown error"}`);
    }
  };

  return (
    <button onClick={handleGoogleSignIn} className="google-signin-button has-icon" aria-label="Sign in with Google">
      <span className="google-signin-icon" aria-hidden="true" />
      Sign in with Google
    </button>
  );
};

export default SigninWithGoogle;
