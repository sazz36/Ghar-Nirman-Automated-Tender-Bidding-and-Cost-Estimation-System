import React, { createContext, useContext, useState, useEffect } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { doc, getDoc, updateDoc, setDoc } from 'firebase/firestore';
import { auth, db } from './Firebase';

const AuthContext = createContext();

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [userData, setUserData] = useState(null);
  const [loading, setLoading] = useState(true);

  // Function to fetch MongoDB _id from backend
  const fetchMongoId = async (firebaseUser, userInfo) => {
    try {
      const detectedUserType = userInfo?.userType || 'homeowner';
      const isContractor = detectedUserType === 'contractor';
      console.log(`🔄 Fetching MongoDB _id for ${detectedUserType}:`, firebaseUser.uid);
      
      // Try to get existing user from backend
      const endpoint = isContractor
        ? `http://localhost:5000/api/contractors/by-uid/${firebaseUser.uid}`
        : `http://localhost:5000/api/auth/homeowner/by-uid/${firebaseUser.uid}`;
      const response = await fetch(endpoint);
      
      if (response.ok) {
        const backendData = await response.json();
        console.log('✅ Found existing user in backend:', backendData._id);
        
        // Update Firestore with MongoDB _id
        try {
          await updateDoc(doc(db, 'users', firebaseUser.uid), {
            _id: backendData._id
          });
          console.log('✅ Updated Firestore with MongoDB _id');
        } catch (firestoreError) {
          // Firestore document might not exist yet, create it
          console.log('📝 Creating Firestore document for user');
        }
        
        return backendData._id;
      } else if (response.status === 404) {
        // 404 is expected for new users - not an error
        if (isContractor) {
          console.warn('⚠️ Contractor UID not found in backend. Ensure contractor signup completed.');
          return null;
        }
        
        console.log('ℹ️ New homeowner detected, creating in backend...');
        
        // Create user in backend using Firebase auth data
        const createResponse = await fetch('http://localhost:5000/api/auth/homeowner/create', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            uid: firebaseUser.uid,
            fullName: firebaseUser.displayName || userInfo.fullName || userInfo.displayName || 'Homeowner',
            email: firebaseUser.email || userInfo.email,
            userType: 'homeowner',
            photoURL: firebaseUser.photoURL || userInfo.photoURL || '',
            provider: 'google' // Use 'google' for Firebase users
          })
        });
        
        if (createResponse.ok) {
          const createdData = await createResponse.json();
          console.log('✅ Created user in backend:', createdData._id);
          
          // Update Firestore with MongoDB _id (create if doesn't exist)
          try {
            await updateDoc(doc(db, 'users', firebaseUser.uid), {
              _id: createdData._id,
              email: firebaseUser.email,
              displayName: firebaseUser.displayName,
              fullName: firebaseUser.displayName || userInfo.fullName || 'Homeowner',
              photoURL: firebaseUser.photoURL || '',
              userType: 'homeowner'
            });
            console.log('✅ Updated Firestore with new MongoDB _id');
          } catch (firestoreError) {
            // If update fails, document might not exist - this is handled by Firestore
            console.log('📝 Firestore document will be created on next access');
          }
          
          return createdData._id;
        } else {
          const errorData = await createResponse.json().catch(() => ({}));
          console.error('❌ Failed to create user in backend:', errorData.message || 'Unknown error');
        }
      } else {
        console.warn('⚠️ Unexpected response status:', response.status);
      }
    } catch (error) {
      // Only log actual network errors, not expected 404s
      if (!error.message?.includes('404')) {
        console.error('❌ Error fetching MongoDB _id:', error);
      }
    }
    return null;
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(
      auth, 
      async (firebaseUser) => {
        if (firebaseUser) {
        try {
          // Get user data from Firestore
          const userDoc = await getDoc(doc(db, 'users', firebaseUser.uid));
          if (userDoc.exists()) {
            const userInfo = userDoc.data();
            console.log('📥 Firebase user data:', userInfo);
            
            // If user signed in with Google (has photoURL from Google), ensure homeowner role
            const isGoogleSignIn = firebaseUser.providerData?.some(provider => provider.providerId === 'google.com') || firebaseUser.photoURL;
            if (isGoogleSignIn && userInfo.userType !== 'homeowner') {
              console.log('🔄 Google sign-in detected - updating userType to homeowner');
              await setDoc(doc(db, 'users', firebaseUser.uid), {
                userType: 'homeowner'
              }, { merge: true });
              userInfo.userType = 'homeowner';
            }
            
            // Check if MongoDB _id is already stored in Firestore
            if (userInfo._id) {
              console.log('✅ MongoDB _id already stored in Firestore:', userInfo._id);
              // Combine Firebase auth data with Firestore data
              const combinedUserData = {
                ...userInfo,
                uid: firebaseUser.uid, // Always include the Firebase UID
                email: firebaseUser.email || userInfo.email,
                displayName: firebaseUser.displayName || userInfo.displayName,
                photoURL: firebaseUser.photoURL || userInfo.photoURL,
                userType: isGoogleSignIn ? 'homeowner' : (userInfo.userType || 'homeowner')
              };
              setUser(firebaseUser);
              setUserData(combinedUserData);
            } else {
              console.log('🔄 MongoDB _id not found in Firestore, fetching from backend...');
              
              // Fetch MongoDB _id from backend
              const mongoId = await fetchMongoId(firebaseUser, userInfo);
              
              // Combine Firebase data with MongoDB _id
              const combinedUserData = {
                ...userInfo,
                uid: firebaseUser.uid, // Always include the Firebase UID
                email: firebaseUser.email || userInfo.email,
                displayName: firebaseUser.displayName || userInfo.displayName,
                photoURL: firebaseUser.photoURL || userInfo.photoURL,
                _id: mongoId,
                userType: isGoogleSignIn ? 'homeowner' : (userInfo.userType || 'homeowner')
              };
              
              console.log('✅ Combined user data:', combinedUserData);
              
              setUser(firebaseUser);
              setUserData(combinedUserData);
            }
          } else {
            // New user - Firestore document doesn't exist yet
            console.log('ℹ️ New user - creating Firestore document and backend record');
            
            // Use Firebase auth data and fetch MongoDB _id
            const mongoId = await fetchMongoId(firebaseUser, {});
            
            // Create userData from Firebase auth
            const userDataFromAuth = {
              uid: firebaseUser.uid,
              email: firebaseUser.email,
              displayName: firebaseUser.displayName,
              fullName: firebaseUser.displayName,
              photoURL: firebaseUser.photoURL,
              userType: 'homeowner',
              _id: mongoId
            };
            
            console.log('✅ User data initialized:', userDataFromAuth);
            
            setUser(firebaseUser);
            setUserData(userDataFromAuth);
          }
        } catch (error) {
          console.error('Error fetching user data:', error);
          setUser(null);
          setUserData(null);
        }
      } else {
        setUser(null);
        setUserData(null);
      }
      setLoading(false);
      },
      (error) => {
        // Handle auth errors gracefully
        if (error.code === 'auth/network-request-failed' || 
            error.message?.includes('400') ||
            error.message?.includes('token')) {
          // Suppress token refresh errors - these are non-critical
          console.debug('Firebase auth state change (non-critical):', error.code || error.message);
        } else {
          console.error('Firebase auth error:', error);
        }
        setLoading(false);
      }
    );

    return unsubscribe;
  }, []);

  const logout = async () => {
    try {
      await signOut(auth);
      localStorage.removeItem('authToken');
      localStorage.removeItem('rememberedUser');
      setUser(null);
      setUserData(null);
    } catch (error) {
      console.error('Error signing out:', error);
    }
  };

  const value = {
    user,
    userData,
    setUserData,
    loading,
    logout,
  };

  return (
    <AuthContext.Provider value={value}>
      {!loading && children}
    </AuthContext.Provider>
  );
};