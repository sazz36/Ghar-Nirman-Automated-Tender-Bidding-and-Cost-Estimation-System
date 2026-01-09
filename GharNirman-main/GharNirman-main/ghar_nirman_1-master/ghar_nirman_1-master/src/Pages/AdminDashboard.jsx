import React, { useState, useEffect } from 'react';
import { 
  FiHome, FiUsers, FiClipboard, FiAlertTriangle, 
  FiBarChart2, FiSettings, FiLogOut, FiChevronDown,
  FiUser, FiBriefcase, FiDollarSign, FiShield, FiTrash2,
  FiEdit, FiFlag, FiCheck, FiX, FiActivity, FiEye
} from 'react-icons/fi';
import { FaBell } from "react-icons/fa";
import './AdminDashboard.css';
import axios from 'axios';
import { subscribeToNotifications, subscribeToPrivateNotifications, EVENTS, CHANNELS } from "../config/pusher";
import { app, analytics } from "./Firebase";

// --- Helper component for documents ---
const DocumentRow = ({ contractorId, docKey, docLabel, docData, verifyDocuments }) => {
    if (!docData) {
        return null;
    }
    const { filePath, status } = docData;
    return (
        <div className="doc-row">
            <span className="doc-label">{docLabel}:</span>
            <a href={`http://localhost:5000/${filePath}`} target="_blank" rel="noopener noreferrer" className="doc-view-btn" title={`View ${docLabel} Document`}><FiEye /></a>
            <span className={`doc-status-badge ${status}`}>{status}</span>
            <button onClick={() => verifyDocuments(contractorId, docKey, 'verified')} disabled={status === 'verified'} className="doc-action-btn verify" title={`Approve ${docLabel}`}><FiCheck /></button>
            <button onClick={() => verifyDocuments(contractorId, docKey, 'rejected')} disabled={status === 'rejected'} className="doc-action-btn reject" title={`Reject ${docLabel}`}><FiX /></button>
        </div>
    );
};

const AdminDashboard = () => {
  // State Management
  const [darkMode, setDarkMode] = useState(false);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [expandedSection, setExpandedSection] = useState(null);
  const [users, setUsers] = useState([]);
  const [bids, setBids] = useState([]);
  const [fraudAlerts, setFraudAlerts] = useState([]);
  const [fraudDetectionLoading, setFraudDetectionLoading] = useState(false);
  const [selectedAlert, setSelectedAlert] = useState(null);
  const [showInvestigateModal, setShowInvestigateModal] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [contractors, setContractors] = useState([]);
  
  // Bid Management States
  const [bidsLoading, setBidsLoading] = useState(false);
  const [bidStatusFilter, setBidStatusFilter] = useState('all');
  const [bidSearchTerm, setBidSearchTerm] = useState('');
  const [selectedBid, setSelectedBid] = useState(null);
  const [showBidDetails, setShowBidDetails] = useState(false);
  const [bidActionLoading, setBidActionLoading] = useState(false);

  // Notification States
  const [notifications, setNotifications] = useState([]);
  const [showNotifications, setShowNotifications] = useState(false);

  // System Settings States
  const [showAISettings, setShowAISettings] = useState(false);
  const [showSecuritySettings, setShowSecuritySettings] = useState(false);
  const [showFraudSettings, setShowFraudSettings] = useState(false);
  const [settingsLoading, setSettingsLoading] = useState(false);
  
  // AI Model Parameters
  const [aiSettings, setAiSettings] = useState({
    xgboostThreshold: 0.75,
    kmeansClusters: 3,
    modelWeight: 0.8,
    minBidAmount: 100000,
    maxBidAmount: 5000000,
    enableAutoReject: true,
    autoRejectThreshold: 0.3,
    learningRate: 0.1,
    maxDepth: 6,
    nEstimators: 100
  });

  // Security Policies
  const [securitySettings, setSecuritySettings] = useState({
    requireKYC: true,
    kycDocuments: ['license', 'registration', 'insurance'],
    minPasswordLength: 8,
    requireSpecialChar: true,
    requireNumbers: true,
    requireUppercase: true,
    sessionTimeout: 30,
    maxLoginAttempts: 5,
    lockoutDuration: 15,
    twoFactorAuth: false,
    emailVerification: true,
    phoneVerification: false
  });

  // Fraud Detection Settings
  const [fraudSettings, setFraudSettings] = useState({
    sensitivityLevel: 'medium', // low, medium, high
    bidRiggingThreshold: 0.7,
    fakeAccountThreshold: 0.6,
    suspiciousActivityThreshold: 0.5,
    enableRealTimeAlerts: true,
    alertEmail: '',
    alertSMS: false,
    autoFlagBids: true,
    flagThreshold: 0.65,
    reviewRequiredThreshold: 0.5,
    enableMLDetection: true
  });

  // Load System Settings from localStorage
  useEffect(() => {
    const loadSettings = () => {
      try {
        const savedAISettings = localStorage.getItem('admin_ai_settings');
        const savedSecuritySettings = localStorage.getItem('admin_security_settings');
        const savedFraudSettings = localStorage.getItem('admin_fraud_settings');
        
        if (savedAISettings) {
          setAiSettings(JSON.parse(savedAISettings));
        }
        if (savedSecuritySettings) {
          setSecuritySettings(JSON.parse(savedSecuritySettings));
        }
        if (savedFraudSettings) {
          setFraudSettings(JSON.parse(savedFraudSettings));
        }
      } catch (err) {
        console.error('Failed to load settings:', err);
      }
    };
    
    loadSettings();
  }, []);

  // Mock Data Initialization
  useEffect(() => {
    // Simulate API fetch
    const mockUsers = [
      { id: 1, name: 'John Contractor', email: 'john@example.com', role: 'contractor', status: 'verified', joinDate: '2023-05-15' },
      { id: 2, name: 'Jane Homeowner', email: 'jane@example.com', role: 'homeowner', status: 'pending', joinDate: '2023-06-20' },
      { id: 3, name: 'Bob Builder', email: 'bob@example.com', role: 'contractor', status: 'verified', joinDate: '2023-04-10' }
    ];

    const mockAlerts = [
      { id: 201, type: 'Bid Rigging', contractor: 'XYZ Builders', severity: 'high', date: '2023-07-06' },
      { id: 202, type: 'Fake Account', user: 'fake@example.com', severity: 'medium', date: '2023-07-04' }
    ];

    setUsers(mockUsers);
    fetchContractors();
    fetchBids();
  }, []);

  // Run fraud detection when bids or contractors change
  useEffect(() => {
    if (bids.length > 0 || contractors.length > 0) {
      runFraudDetection();
    }
  }, [bids, contractors, fraudSettings]);

  // Setup Pusher notifications for admins
  useEffect(() => {
    console.log("Setting up Pusher notifications for admin");

    // Subscribe to general admin notifications
    const unsubscribeGeneral = subscribeToNotifications(
      CHANNELS.ADMINS, 
      EVENTS.CONTRACTOR_APPROVAL_REQUEST, 
      (data) => {
        setNotifications(prev => [
          ...prev,
          { ...data, timestamp: new Date().toISOString() }
        ]);
      }
    );

    // Subscribe to contractor approval notifications
    const unsubscribeApprovals = subscribeToNotifications(
      CHANNELS.CONTRACTOR_APPROVALS, 
      EVENTS.CONTRACTOR_APPROVAL_REQUEST, 
      (data) => {
        setNotifications(prev => [
          ...prev,
          { ...data, timestamp: new Date().toISOString() }
        ]);
      }
    );

    return () => {
      unsubscribeGeneral();
      unsubscribeApprovals();
    };
  }, []);

  const fetchBids = async () => {
    setBidsLoading(true);
    try {
      const response = await axios.get('http://localhost:5000/api/bids');
      console.log('Fetched bids:', response.data);
      setBids(response.data.bids || []);
    } catch (error) {
      console.error('Failed to fetch bids:', error);
      // Fallback to mock data if API fails
      setBids([
        { 
          _id: 'bid1', 
          tenderTitle: 'House Construction', 
          contractor_name: 'John Contractor', 
          bidAmount: 50000, 
          status: 'Under Review', 
          submissionDate: '2023-07-01',
          projectDuration: 90,
          warranty: 12,
          clientRating: 4.5,
          successRate: 85
        },
        { 
          _id: 'bid2', 
          tenderTitle: 'Road Repair', 
          contractor_name: 'ABC Builders', 
          bidAmount: 120000, 
          status: 'Accepted', 
          submissionDate: '2023-07-05',
          projectDuration: 120,
          warranty: 24,
          clientRating: 4.2,
          successRate: 78
        },
        { 
          _id: 'bid3', 
          tenderTitle: 'Office Renovation', 
          contractor_name: 'Bob Builder', 
          bidAmount: 75000, 
          status: 'Rejected', 
          submissionDate: '2023-07-03',
          projectDuration: 60,
          warranty: 18,
          clientRating: 3.8,
          successRate: 72
        }
      ]);
    } finally {
      setBidsLoading(false);
    }
  };

  const fetchContractors = async () => {
    setLoading(true);
    try {
      const res = await axios.get("http://localhost:5000/api/contractors");
      console.log("Fetched contractors:", res.data);
      setContractors(res.data.contractors || []);
      
      // Debug: Check documents for each contractor
      if (res.data.contractors) {
        res.data.contractors.forEach((contractor, index) => {
          console.log(`Contractor ${index + 1} (${contractor.fullName}) documents:`, contractor.documents);
        });
      }
    } catch (err) {
      console.error("Failed to fetch contractors:", err);
      // Fallback to mock data if API fails
      setContractors([
        {
          _id: "mock1",
          fullName: "John Contractor",
          email: "john@example.com",
          companyName: "ABC Construction",
          phoneNumber: "+1234567890",
          yearsOfExperience: 5,
          status: "pending",
          createdAt: new Date().toISOString()
        }
      ]);
    } finally {
      setLoading(false);
    }
  };

  const updateBidStatus = async (bidId, newStatus) => {
    setBidActionLoading(true);
    try {
      // Use PATCH instead of PUT
      const response = await axios.patch(`http://localhost:5000/api/bids/${bidId}/status`, {
        status: newStatus,
      });

      const isSuccess = response.data.success ?? response.status === 200;
      
      if (isSuccess) {
        alert(`Bid status updated to ${newStatus} successfully!`);
        fetchBids(); // Refresh the bids list
      } else {
        alert(`Failed to update bid status: ${response.data.message || 'Unknown error'}`);
      }
    } catch (error) {
      console.error('Failed to update bid status:', error);
      alert(`Failed to update bid status: ${error.response?.data?.message || error.message}`);
    } finally {
      setBidActionLoading(false);
    }
  };

  const deleteBid = async (bidId) => {
    if (window.confirm("Are you sure you want to delete this bid?")) {
      try {
        const response = await axios.delete(`http://localhost:5000/api/bids/${bidId}`);
        
        if (response.data.success) {
          alert("Bid deleted successfully!");
          fetchBids(); // Refresh the bids list
        } else {
          alert(`Failed to delete bid: ${response.data.message}`);
        }
      } catch (error) {
        console.error('Failed to delete bid:', error);
        alert(`Failed to delete bid: ${error.response?.data?.message || error.message}`);
      }
    }
  };

  const viewBidDetails = (bid) => {
    setSelectedBid(bid);
    setShowBidDetails(true);
  };

  const verifyContractor = async (contractorId, status) => {
    try {
      const verificationNotes = status === 'verified' 
        ? 'Approved by admin after review' 
        : 'Rejected by admin - please contact support for more information';
      
      const response = await axios.put(`http://localhost:5000/api/contractors/${contractorId}/verify`, {
        status,
        verificationNotes,
        verifiedBy: 'admin'
      });
      
      if (response.data.success) {
        alert(`Contractor ${status} successfully! ${status === 'verified' ? 'They can now login to the platform.' : 'They will not be able to login.'}`);
        fetchContractors(); // Refresh the list
      } else {
        alert(`Failed to ${status} contractor: ${response.data.message}`);
      }
    } catch (err) {
      console.error("Failed to verify contractor:", err);
      alert(`Failed to ${status} contractor: ${err.response?.data?.message || err.message}`);
    }
  };

  const deleteContractor = async (contractorId) => {
    if (window.confirm("Are you sure you want to delete this contractor?")) {
      try {
        await axios.delete(`http://localhost:5000/api/contractors/${contractorId}`);
        alert("Contractor deleted successfully!");
        fetchContractors(); // Refresh the list
      } catch (err) {
        console.error("Failed to delete contractor:", err);
        alert("Failed to delete contractor");
      }
    }
  };

  const verifyDocuments = async (contractorId, documentType, status) => {
    try {
      const response = await axios.put(
        `http://localhost:5000/api/contractors/${contractorId}/verify-documents`,
        { documentType, status },
        {
          headers: {
            'Content-Type': 'application/json',
            ...(localStorage.getItem('adminToken') && { 'Authorization': `Bearer ${localStorage.getItem('adminToken')}` })
          }
        }
      );

      if (response.data.success) {
        alert(`Document ${status} successfully!`);
        fetchContractors(); // Refresh list
      } else {
        alert(`Verification failed: ${response.data.error}`);
      }
    } catch (err) {
      console.error("Document verification failed:", err);
      let errorMessage = "Document verification failed";
      if (err.response) {
        errorMessage = err.response.data.error || err.response.data.message || `Server error: ${err.response.status}`;
      } else if (err.request) {
        errorMessage = "No response from server";
      }
      alert(errorMessage);
    }
  };

  // Real-time Fraud Detection Analysis Functions
  // Detect Bid Rigging Patterns
  const detectBidRigging = (bids) => {
    const alerts = [];
    const threshold = fraudSettings.bidRiggingThreshold;

    // Group bids by tender
    const bidsByTender = {};
    bids.forEach(bid => {
      const tenderId = bid.tender?._id || bid.tender || 'unknown';
      if (!bidsByTender[tenderId]) {
        bidsByTender[tenderId] = [];
      }
      bidsByTender[tenderId].push(bid);
    });

    // Check for suspicious patterns
    Object.entries(bidsByTender).forEach(([tenderId, tenderBids]) => {
      if (tenderBids.length < 2) return;

      // Pattern 1: Very similar bid amounts (within 1%)
      const amounts = tenderBids.map(b => b.bidAmount).sort((a, b) => a - b);
      const suspiciousPairs = [];
      for (let i = 0; i < amounts.length - 1; i++) {
        const diff = Math.abs(amounts[i + 1] - amounts[i]) / amounts[i];
        if (diff < 0.01 && diff > 0) {
          suspiciousPairs.push({ amount1: amounts[i], amount2: amounts[i + 1] });
        }
      }

      if (suspiciousPairs.length > 0) {
        const score = Math.min(0.9, 0.5 + (suspiciousPairs.length * 0.1));
        if (score >= threshold) {
          alerts.push({
            id: `bid-rigging-${tenderId}-${Date.now()}`,
            type: 'Bid Rigging',
            severity: score >= 0.8 ? 'high' : score >= 0.6 ? 'medium' : 'low',
            description: `Suspicious bid pattern detected: ${suspiciousPairs.length} pairs of bids with nearly identical amounts`,
            tenderId: tenderId,
            tenderTitle: tenderBids[0]?.tenderTitle || 'Unknown Tender',
            bids: tenderBids,
            score: score,
            date: new Date().toISOString(),
            status: 'active'
          });
        }
      }

      // Pattern 2: Same contractor submitting multiple bids
      const contractorCounts = {};
      tenderBids.forEach(bid => {
        const contractorId = bid.contractor?._id || bid.contractor || bid.contractor_name;
        contractorCounts[contractorId] = (contractorCounts[contractorId] || 0) + 1;
      });

      Object.entries(contractorCounts).forEach(([contractorId, count]) => {
        if (count > 1) {
          const score = Math.min(0.95, 0.6 + (count * 0.15));
          if (score >= threshold) {
            alerts.push({
              id: `multiple-bids-${contractorId}-${tenderId}-${Date.now()}`,
              type: 'Multiple Bids from Same Contractor',
              severity: score >= 0.8 ? 'high' : 'medium',
              description: `Contractor submitted ${count} bids for the same tender`,
              contractorId: contractorId,
              contractorName: tenderBids.find(b => (b.contractor?._id || b.contractor || b.contractor_name) === contractorId)?.contractor_name || 'Unknown',
              tenderId: tenderId,
              tenderTitle: tenderBids[0]?.tenderTitle || 'Unknown Tender',
              bidCount: count,
              score: score,
              date: new Date().toISOString(),
              status: 'active'
            });
          }
        }
      });
    });

    return alerts;
  };

  // Detect Fake Accounts
  const detectFakeAccounts = (contractors) => {
    const alerts = [];
    const threshold = fraudSettings.fakeAccountThreshold;

    contractors.forEach(contractor => {
      let score = 0;
      const reasons = [];

      // Check 1: Missing required documents
      const requiredDocs = ['licenseFile', 'registrationCertificate', 'insuranceDocument'];
      const missingDocs = requiredDocs.filter(doc => !contractor.documents?.[doc]);
      if (missingDocs.length > 0) {
        score += 0.2 * missingDocs.length;
        reasons.push(`Missing ${missingDocs.length} required document(s)`);
      }

      // Check 2: Very low experience but high success rate (suspicious)
      if (contractor.yearsOfExperience && contractor.yearsOfExperience < 2) {
        if (contractor.successRate && contractor.successRate > 90) {
          score += 0.3;
          reasons.push('Low experience but unusually high success rate');
        }
      }

      // Check 3: Rejected documents
      const rejectedDocs = requiredDocs.filter(doc => 
        contractor.documents?.[doc]?.status === 'rejected'
      );
      if (rejectedDocs.length > 0) {
        score += 0.25 * rejectedDocs.length;
        reasons.push(`${rejectedDocs.length} document(s) rejected`);
      }

      // Check 4: Suspicious email pattern
      if (contractor.email) {
        const emailPattern = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i;
        if (!emailPattern.test(contractor.email)) {
          score += 0.15;
          reasons.push('Invalid email format');
        }
        // Check for suspicious email domains
        const suspiciousDomains = ['tempmail', 'throwaway', 'fake', 'test'];
        if (suspiciousDomains.some(domain => contractor.email.toLowerCase().includes(domain))) {
          score += 0.2;
          reasons.push('Suspicious email domain');
        }
      }

      // Check 5: No phone number or invalid format
      if (!contractor.phoneNumber || contractor.phoneNumber.length < 10) {
        score += 0.1;
        reasons.push('Missing or invalid phone number');
      }

      if (score >= threshold) {
        alerts.push({
          id: `fake-account-${contractor._id}-${Date.now()}`,
          type: 'Fake Account',
          severity: score >= 0.7 ? 'high' : score >= 0.5 ? 'medium' : 'low',
          description: reasons.join('; '),
          contractorId: contractor._id,
          contractorName: contractor.fullName || contractor.companyName || 'Unknown',
          email: contractor.email,
          score: score,
          reasons: reasons,
          date: new Date().toISOString(),
          status: 'active'
        });
      }
    });

    return alerts;
  };

  // Detect Suspicious Activity
  const detectSuspiciousActivity = (bids, contractors) => {
    const alerts = [];
    const threshold = fraudSettings.suspiciousActivityThreshold;

    // Pattern 1: Contractor with high rejection history
    contractors.forEach(contractor => {
      if (contractor.rejectionHistory && contractor.rejectionHistory >= 3) {
        const score = Math.min(0.8, 0.3 + (contractor.rejectionHistory * 0.1));
        if (score >= threshold) {
          alerts.push({
            id: `high-rejections-${contractor._id}-${Date.now()}`,
            type: 'High Rejection History',
            severity: contractor.rejectionHistory >= 5 ? 'high' : 'medium',
            description: `Contractor has ${contractor.rejectionHistory} previous rejections`,
            contractorId: contractor._id,
            contractorName: contractor.fullName || contractor.companyName || 'Unknown',
            rejectionCount: contractor.rejectionHistory,
            score: score,
            date: new Date().toISOString(),
            status: 'active'
          });
        }
      }
    });

    // Pattern 2: Bids with unusually low amounts (potential lowballing)
    bids.forEach(bid => {
      if (bid.bidAmount && bid.tender) {
        // Compare with other bids for same tender
        const sameTenderBids = bids.filter(b => 
          (b.tender?._id || b.tender) === (bid.tender?._id || bid.tender)
        );
        if (sameTenderBids.length > 1) {
          const avgAmount = sameTenderBids.reduce((sum, b) => sum + (b.bidAmount || 0), 0) / sameTenderBids.length;
          const deviation = (avgAmount - bid.bidAmount) / avgAmount;
          
          if (deviation > 0.3) { // 30% below average
            const score = Math.min(0.7, 0.4 + (deviation * 0.5));
            if (score >= threshold) {
              alerts.push({
                id: `lowball-bid-${bid._id}-${Date.now()}`,
                type: 'Suspicious Low Bid',
                severity: deviation > 0.5 ? 'high' : 'medium',
                description: `Bid amount is ${(deviation * 100).toFixed(1)}% below average for this tender`,
                bidId: bid._id,
                bidAmount: bid.bidAmount,
                averageAmount: avgAmount,
                contractorName: bid.contractor_name || 'Unknown',
                tenderTitle: bid.tenderTitle || 'Unknown',
                score: score,
                date: new Date().toISOString(),
                status: 'active'
              });
            }
          }
        }
      }
    });

    // Pattern 3: Rapid bid submissions from same contractor
    const contractorBidTimestamps = {};
    bids.forEach(bid => {
      const contractorId = bid.contractor?._id || bid.contractor || bid.contractor_name;
      if (!contractorBidTimestamps[contractorId]) {
        contractorBidTimestamps[contractorId] = [];
      }
      if (bid.submissionDate) {
        contractorBidTimestamps[contractorId].push(new Date(bid.submissionDate).getTime());
      }
    });

    Object.entries(contractorBidTimestamps).forEach(([contractorId, timestamps]) => {
      if (timestamps.length >= 3) {
        timestamps.sort((a, b) => a - b);
        const timeSpans = [];
        for (let i = 0; i < timestamps.length - 1; i++) {
          timeSpans.push(timestamps[i + 1] - timestamps[i]);
        }
        const avgTimeSpan = timeSpans.reduce((sum, t) => sum + t, 0) / timeSpans.length;
        // If average time between bids is less than 1 hour, it's suspicious
        if (avgTimeSpan < 3600000) { // 1 hour in milliseconds
          const score = Math.min(0.75, 0.4 + (timestamps.length * 0.1));
          if (score >= threshold) {
            alerts.push({
              id: `rapid-bids-${contractorId}-${Date.now()}`,
              type: 'Rapid Bid Submissions',
              severity: timestamps.length >= 5 ? 'high' : 'medium',
              description: `Contractor submitted ${timestamps.length} bids within a short time period`,
              contractorId: contractorId,
              bidCount: timestamps.length,
              averageTimeSpan: avgTimeSpan,
              score: score,
              date: new Date().toISOString(),
              status: 'active'
            });
          }
        }
      }
    });

    return alerts;
  };

  // Real-time Fraud Detection Analysis
  const runFraudDetection = async () => {
    if (!fraudSettings.enableMLDetection) {
      setFraudAlerts([]);
      return;
    }

    setFraudDetectionLoading(true);
    try {
      const alerts = [];

      // 1. Analyze Bids for Bid Rigging
      const bidRiggingAlerts = detectBidRigging(bids);
      alerts.push(...bidRiggingAlerts);

      // 2. Analyze Contractors for Fake Accounts
      const fakeAccountAlerts = detectFakeAccounts(contractors);
      alerts.push(...fakeAccountAlerts);

      // 3. Analyze for Suspicious Activity
      const suspiciousActivityAlerts = detectSuspiciousActivity(bids, contractors);
      alerts.push(...suspiciousActivityAlerts);

      // Sort by severity and date
      alerts.sort((a, b) => {
        const severityOrder = { high: 3, medium: 2, low: 1 };
        if (severityOrder[b.severity] !== severityOrder[a.severity]) {
          return severityOrder[b.severity] - severityOrder[a.severity];
        }
        return new Date(b.date) - new Date(a.date);
      });

      setFraudAlerts(alerts);
    } catch (err) {
      console.error('Fraud detection error:', err);
    } finally {
      setFraudDetectionLoading(false);
    }
  };

  const investigateAlert = (alert) => {
    setSelectedAlert(alert);
    setShowInvestigateModal(true);
  };

  // Helper Functions
  const toggleSection = (section) => {
    setExpandedSection(expandedSection === section ? null : section);
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString();
  };

  // Core Functionalities
  const deleteUser = (userId) => {
    setUsers(users.filter(user => user.id !== userId));
  };

  const toggleUserStatus = (userId) => {
    setUsers(users.map(user => 
      user.id === userId ? { 
        ...user, 
        status: user.status === 'verified' ? 'pending' : 'verified' 
      } : user
    ));
  };

  const resolveAlert = async (alertId) => {
    try {
      // Update alert status (can be extended to API call)
      setFraudAlerts(fraudAlerts.map(alert => 
        alert.id === alertId ? { ...alert, status: 'resolved', resolvedAt: new Date().toISOString() } : alert
      ));
      
      // Remove from active alerts after a delay
      setTimeout(() => {
        setFraudAlerts(prev => prev.filter(alert => alert.id !== alertId));
      }, 500);
    } catch (err) {
      console.error('Failed to resolve alert:', err);
    }
  };

  // System Settings Functions
  const saveAISettings = async () => {
    setSettingsLoading(true);
    try {
      // Save to localStorage (can be extended to API)
      localStorage.setItem('admin_ai_settings', JSON.stringify(aiSettings));
      
      // TODO: Add API call here if backend endpoint exists
      // await axios.put('http://localhost:5000/api/admin/settings/ai', aiSettings);
      
      alert('AI Model Parameters saved successfully!');
      setShowAISettings(false);
    } catch (err) {
      console.error('Failed to save AI settings:', err);
      alert('Failed to save AI settings. Please try again.');
    } finally {
      setSettingsLoading(false);
    }
  };

  const saveSecuritySettings = async () => {
    setSettingsLoading(true);
    try {
      localStorage.setItem('admin_security_settings', JSON.stringify(securitySettings));
      
      // TODO: Add API call here if backend endpoint exists
      // await axios.put('http://localhost:5000/api/admin/settings/security', securitySettings);
      
      alert('Security Policies saved successfully!');
      setShowSecuritySettings(false);
    } catch (err) {
      console.error('Failed to save security settings:', err);
      alert('Failed to save security settings. Please try again.');
    } finally {
      setSettingsLoading(false);
    }
  };

  const saveFraudSettings = async () => {
    setSettingsLoading(true);
    try {
      localStorage.setItem('admin_fraud_settings', JSON.stringify(fraudSettings));
      
      // TODO: Add API call here if backend endpoint exists
      // await axios.put('http://localhost:5000/api/admin/settings/fraud', fraudSettings);
      
      alert('Fraud Detection settings saved successfully!');
      setShowFraudSettings(false);
    } catch (err) {
      console.error('Failed to save fraud settings:', err);
      alert('Failed to save fraud settings. Please try again.');
    } finally {
      setSettingsLoading(false);
    }
  };

  // Filtered Data
  const filteredUsers = users.filter(user => 
    user.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    user.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const filteredBids = bids.filter(bid => {
    const matchesSearch = 
      bid.tenderTitle?.toLowerCase().includes(bidSearchTerm.toLowerCase()) ||
      bid.contractor_name?.toLowerCase().includes(bidSearchTerm.toLowerCase()) ||
      bid._id?.toLowerCase().includes(bidSearchTerm.toLowerCase());
    
    const matchesStatus = bidStatusFilter === 'all' || bid.status === bidStatusFilter;
    
    return matchesSearch && matchesStatus;
  });

  const flaggedBids = bids.filter(bid => bid.status === 'Rejected');
  const activeBids = bids.filter(bid => bid.status === 'Under Review');
  const acceptedBids = bids.filter(bid => bid.status === 'Accepted');

  // Components
  const DashboardOverview = () => (
    <div className="dashboard-overview">
      <div className="stats-grid">
        <StatCard 
          icon={<FiUsers />} 
          title="Total Users" 
          value={users.length} 
          change="+12%"
        />
        <StatCard 
          icon={<FiBriefcase />} 
          title="Active Bids" 
          value={activeBids.length} 
          change="+5%"
        />
        <StatCard 
          icon={<FiAlertTriangle />} 
          title="Rejected Bids" 
          value={flaggedBids.length} 
          change="+2"
          warning
        />
        <StatCard 
          icon={<FiActivity />} 
          title="Accepted Bids" 
          value={acceptedBids.length} 
          change="+1.2%"
        />
      </div>

      <div className="recent-activity">
        <h3>Recent Bids</h3>
        <div className="card bid-monitoring table-shell">
          <table>
            <thead>
              <tr>
                <th>Bid ID</th>
                <th>Project</th>
                <th>Contractor</th>
                <th>Amount</th>
                <th>Date</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {bids.slice(0, 5).map(bid => (
                <tr key={bid._id}>
                  <td>#{bid._id.slice(-6)}</td>
                  <td>{bid.tenderTitle}</td>
                  <td>{bid.contractor_name || 'Unknown'}</td>
                  <td>{formatCurrency(bid.bidAmount)}</td>
                  <td>{formatDate(bid.submissionDate)}</td>
                  <td>
                    <span className={`status-badge ${bid.status?.toLowerCase().replace(' ', '-')}`}>{bid.status}</span>
                  </td>
                  <td>
                    <div className="action-buttons">
                    <button 
                      className="action-btn primary"
                        style={{padding: 0, minWidth: 24, width: 24, height: 24, fontSize: 0}}
                      onClick={() => viewBidDetails(bid)}
                        title="View Details"
                    >
                        <FiEye style={{width: 13, height: 13}} />
                    </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );

  const UserManagement = () => {
    const pendingCount = contractors.filter(c => c.status === 'pending').length;
    const verifiedCount = contractors.filter(c => c.status === 'verified').length;
    const rejectedCount = contractors.filter(c => c.status === 'rejected').length;
    
    return (
    <div className="user-management">
      <div className="header-actions">
        <h2>Contractor Management</h2>
        <div className="contractor-stats">
          <span className="stat-item pending">Pending: {pendingCount}</span>
          <span className="stat-item verified">Verified: {verifiedCount}</span>
          <span className="stat-item rejected">Rejected: {rejectedCount}</span>
        </div>
        <div className="search-filter">
          <input 
            type="text" 
            placeholder="Search contractors..." 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          <select 
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All Status</option>
            <option value="pending">Pending</option>
            <option value="verified">Verified</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>
      </div>
      
      {loading ? (
        <div className="loading">Loading contractors...</div>
      ) : (
        <div className="card table-shell">
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Name</th>
                <th>Company</th>
                <th>Documents</th>
                <th>Actions</th>
              </tr>
            </thead>
                              <tbody>
                    {contractors
                      .filter(contractor => {
                        const matchesSearch = 
                          contractor.fullName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          contractor.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          contractor.companyName?.toLowerCase().includes(searchTerm.toLowerCase());
                        
                        const matchesStatus = statusFilter === 'all' || contractor.status === statusFilter;
                        
                        return matchesSearch && matchesStatus;
                      })
                      .map(contractor => (
                      <tr key={contractor._id}>
                        <td>#{contractor._id.slice(-6)}</td>
                        <td>
                          <div className="user-info">
                            <FiUser className="user-icon" />
                            <div>
                          <div className="user-name"><strong>{contractor.fullName}</strong></div>
                              <div className="user-email">{contractor.email}</div>
                          <div className="user-phone small text-muted">{contractor.phoneNumber}</div>
                            </div>
                          </div>
                        </td>
                        <td>
                          <div className="company-info">
                        <div className="company-name"><strong>{contractor.companyName}</strong></div>
                        <div className="company-reg small text-muted">Reg: {contractor.companyRegistrationNumber || 'N/A'}</div>
                          </div>
                        </td>
                        <td>
                          <div className="documents-info">
                        <DocumentRow {...{contractorId: contractor._id, docKey: "licenseFile", docLabel: "License", docData: contractor.documents?.licenseFile, verifyDocuments}} />
                        <DocumentRow {...{contractorId: contractor._id, docKey: "registrationCertificate", docLabel: "Registration", docData: contractor.documents?.registrationCertificate, verifyDocuments}} />
                        <DocumentRow {...{contractorId: contractor._id, docKey: "insuranceDocument", docLabel: "Insurance", docData: contractor.documents?.insuranceDocument, verifyDocuments}} />
                            {(!contractor.documents?.licenseFile && !contractor.documents?.registrationCertificate && !contractor.documents?.insuranceDocument) && (
                            <div className="doc-row"><span className="no-documents">No documents uploaded</span></div>
                            )}
                          </div>
                        </td>
                        <td>
                          <div className="action-buttons">
                            {contractor.status === 'pending' && (
                              <>
                            <button className="action-btn primary" onClick={() => verifyContractor(contractor._id, 'verified')}><FiCheck /> Verify</button>
                            <button className="action-btn warning" onClick={() => verifyContractor(contractor._id, 'rejected')}><FiX /> Reject</button>
                              </>
                            )}
                        {(contractor.status === 'verified' || contractor.status === 'rejected') && (
                          <div className="status-label"><span className={`status-badge ${contractor.status}`}>{contractor.status.charAt(0).toUpperCase() + contractor.status.slice(1)}</span></div>
                        )}
                        <button className="action-btn danger" onClick={() => deleteContractor(contractor._id)} title="Permanently Delete Contractor"><FiTrash2 /> Delete</button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
          </table>
          
          {contractors.length === 0 && (
            <div className="no-data">
              <p>No contractors found</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
  };

  const BidMonitoring = () => (
    <div className="bid-monitoring">
      <div className="header-actions">
        <h2>Bid Management</h2>
        <div className="bid-stats">
          <span className="stat-item">Total: {bids.length}</span>
          <span className="stat-item active">Active: {activeBids.length}</span>
          <span className="stat-item accepted">Accepted: {acceptedBids.length}</span>
          <span className="stat-item rejected">Rejected: {flaggedBids.length}</span>
        </div>
        <div className="search-filter">
          <input 
            type="text" 
            placeholder="Search bids..." 
            value={bidSearchTerm}
            onChange={(e) => setBidSearchTerm(e.target.value)}
          />
          <select 
            value={bidStatusFilter}
            onChange={(e) => setBidStatusFilter(e.target.value)}
          >
            <option value="all">All Status</option>
            <option value="Under Review">Under Review</option>
            <option value="Accepted">Accepted</option>
            <option value="Rejected">Rejected</option>
          </select>
        </div>
      </div>

      {bidsLoading ? (
        <div className="loading">Loading bids...</div>
      ) : (
        <div className="card">
          <table>
            <thead>
              <tr>
                <th>Bid ID</th>
                <th>Project</th>
                <th>Contractor</th>
                <th>Amount</th>
                <th>Duration</th>
                <th>Rating</th>
                <th>Date</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredBids.map(bid => (
                <tr key={bid._id}>
                  <td>#{bid._id.slice(-6)}</td>
                  <td>{bid.tenderTitle}</td>
                  <td>{bid.contractor_name || 'Unknown'}</td>
                  <td>{formatCurrency(bid.bidAmount)}</td>
                  <td>{bid.projectDuration || '-'} days</td>
                  <td>
                    <div className="rating-display">
                      {bid.clientRating ? (
                        <>
                          <span className="stars">
                            {"★".repeat(Math.floor(bid.clientRating))}
                            {"☆".repeat(5 - Math.floor(bid.clientRating))}
                          </span>
                          <span className="rating-number">({bid.clientRating})</span>
                        </>
                      ) : '-'}
                    </div>
                  </td>
                  <td>{formatDate(bid.submissionDate)}</td>
                  <td>
                    <span className={`status-badge ${bid.status?.toLowerCase().replace(' ', '-')}`}>
                      {bid.status}
                    </span>
                  </td>
                  <td>
                    <div className="action-buttons">
                      <button 
                        className="action-btn primary"
                        onClick={() => viewBidDetails(bid)}
                      >
                        <FiEye /> View
                      </button>
                      {bid.status === 'Under Review' && (
                        <>
                          <button 
                            className="action-btn success"
                            onClick={() => updateBidStatus(bid._id, 'Accepted')}
                          >
                            <FiCheck /> Accept
                          </button>
                          <button 
                            className="action-btn warning"
                            onClick={() => updateBidStatus(bid._id, 'Rejected')}
                          >
                            <FiX /> Reject
                          </button>
                        </>
                      )}
                      <button 
                        className="action-btn danger"
                        onClick={() => deleteBid(bid._id)}
                      >
                        <FiTrash2 /> Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          
          {filteredBids.length === 0 && (
            <div className="no-data">
              <p>No bids found</p>
            </div>
          )}
        </div>
      )}

      {/* Bid Details Modal */}
      {showBidDetails && selectedBid && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h3>Bid Details</h3>
              <button 
                className="modal-close"
                onClick={() => setShowBidDetails(false)}
              >
                <FiX />
              </button>
            </div>
            <div className="modal-body">
              <div className="bid-details-grid">
                <div className="detail-item">
                  <label>Bid ID:</label>
                  <span>#{selectedBid._id.slice(-6)}</span>
                </div>
                <div className="detail-item">
                  <label>Project:</label>
                  <span>{selectedBid.tenderTitle}</span>
                </div>
                <div className="detail-item">
                  <label>Contractor:</label>
                  <span>{selectedBid.contractor_name || 'Unknown'}</span>
                </div>
                <div className="detail-item">
                  <label>Bid Amount:</label>
                  <span>{formatCurrency(selectedBid.bidAmount)}</span>
                </div>
                <div className="detail-item">
                  <label>Project Duration:</label>
                  <span>{selectedBid.projectDuration || '-'} days</span>
                </div>
                <div className="detail-item">
                  <label>Warranty Period:</label>
                  <span>{selectedBid.warranty || '-'} months</span>
                </div>
                <div className="detail-item">
                  <label>Client Rating:</label>
                  <span>
                    {selectedBid.clientRating ? (
                      <>
                        {"★".repeat(Math.floor(selectedBid.clientRating))}
                        {"☆".repeat(5 - Math.floor(selectedBid.clientRating))}
                        ({selectedBid.clientRating})
                      </>
                    ) : 'N/A'}
                  </span>
                </div>
                <div className="detail-item">
                  <label>Success Rate:</label>
                  <span>{selectedBid.successRate || '-'}%</span>
                </div>
                <div className="detail-item">
                  <label>Safety Certification:</label>
                  <span>{selectedBid.safetyCertification || 'N/A'}</span>
                </div>
                <div className="detail-item">
                  <label>License Category:</label>
                  <span>{selectedBid.licenseCategory || 'N/A'}</span>
                </div>
                <div className="detail-item">
                  <label>Status:</label>
                  <span className={`status-badge ${selectedBid.status?.toLowerCase().replace(' ', '-')}`}>
                    {selectedBid.status}
                  </span>
                </div>
                <div className="detail-item">
                  <label>Submission Date:</label>
                  <span>{formatDate(selectedBid.submissionDate)}</span>
                </div>
                {selectedBid.notes && (
                  <div className="detail-item full-width">
                    <label>Notes:</label>
                    <span>{selectedBid.notes}</span>
                  </div>
                )}
              </div>
            </div>
            <div className="modal-footer">
              {selectedBid.status === 'Under Review' && (
                <>
                  <button 
                    className="action-btn success"
                    onClick={() => {
                      updateBidStatus(selectedBid._id, 'Accepted');
                      setShowBidDetails(false);
                    }}
                  >
                    <FiCheck /> Accept Bid
                  </button>
                  <button 
                    className="action-btn warning"
                    onClick={() => {
                      updateBidStatus(selectedBid._id, 'Rejected');
                      setShowBidDetails(false);
                    }}
                  >
                    <FiX /> Reject Bid
                  </button>
                </>
              )}
              <button 
                className="action-btn secondary"
                onClick={() => setShowBidDetails(false)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  const FraudDetection = () => {
    const activeAlerts = fraudAlerts.filter(alert => alert.status !== 'resolved');
    const highSeverityCount = activeAlerts.filter(a => a.severity === 'high').length;
    const mediumSeverityCount = activeAlerts.filter(a => a.severity === 'medium').length;
    const lowSeverityCount = activeAlerts.filter(a => a.severity === 'low').length;

    return (
    <div className="fraud-detection">
        <div className="fraud-header">
          <div>
      <h2>Fraud Detection Alerts</h2>
            <p className="fraud-subtitle">Real-time monitoring and analysis</p>
          </div>
          <div className="fraud-stats">
            <button 
              className="action-btn primary" 
              onClick={runFraudDetection}
              disabled={fraudDetectionLoading}
            >
              {fraudDetectionLoading ? 'Analyzing...' : 'Run Analysis'}
            </button>
          </div>
        </div>

        <div className="alert-summary">
          <div className="summary-card high">
            <span className="summary-label">High Severity</span>
            <span className="summary-count">{highSeverityCount}</span>
          </div>
          <div className="summary-card medium">
            <span className="summary-label">Medium Severity</span>
            <span className="summary-count">{mediumSeverityCount}</span>
          </div>
          <div className="summary-card low">
            <span className="summary-label">Low Severity</span>
            <span className="summary-count">{lowSeverityCount}</span>
          </div>
          <div className="summary-card total">
            <span className="summary-label">Total Alerts</span>
            <span className="summary-count">{activeAlerts.length}</span>
          </div>
        </div>

        {fraudDetectionLoading ? (
          <div className="loading">Running fraud detection analysis...</div>
        ) : activeAlerts.length === 0 ? (
          <div className="no-alerts">
            <FiAlertTriangle className="no-alerts-icon" />
            <p>No fraud alerts detected</p>
            <small>All bids and contractors appear to be legitimate</small>
          </div>
        ) : (
      <div className="alerts-grid">
            {activeAlerts.map(alert => (
          <div key={alert.id} className={`alert-card ${alert.severity}`}>
            <div className="alert-header">
              <FiAlertTriangle className="alert-icon" />
                  <div className="alert-info">
                <h3>{alert.type}</h3>
                    <p>{alert.contractorName || alert.contractor || alert.user || 'Unknown'}</p>
                    {alert.description && (
                      <small className="alert-description">{alert.description}</small>
                    )}
              </div>
                  <div className="alert-meta">
                    <span className="alert-score">Score: {(alert.score * 100).toFixed(0)}%</span>
                    <span className="alert-date">{formatDate(alert.date)}</span>
                  </div>
            </div>
            <div className="alert-actions">
                  <button 
                    className="action-btn danger" 
                    onClick={() => resolveAlert(alert.id)}
                    title="Dismiss Alert"
                  >
                <FiX /> Dismiss
              </button>
                  <button 
                    className="action-btn primary"
                    onClick={() => investigateAlert(alert)}
                    title="Investigate Details"
                  >
                <FiEdit /> Investigate
              </button>
            </div>
          </div>
        ))}
      </div>
        )}

        {/* Investigation Modal */}
        {showInvestigateModal && selectedAlert && (
          <div className="modal-overlay">
            <div className="modal-content">
              <div className="modal-header">
                <h3>Investigate Alert: {selectedAlert.type}</h3>
                <button 
                  className="modal-close"
                  onClick={() => {
                    setShowInvestigateModal(false);
                    setSelectedAlert(null);
                  }}
                >
                  <FiX />
                </button>
              </div>
              <div className="modal-body">
                <div className="investigation-details">
                  <div className="detail-section">
                    <h4>Alert Information</h4>
                    <div className="detail-grid">
                      <div className="detail-item">
                        <label>Type:</label>
                        <span>{selectedAlert.type}</span>
                      </div>
                      <div className="detail-item">
                        <label>Severity:</label>
                        <span className={`status-badge ${selectedAlert.severity}`}>
                          {selectedAlert.severity.toUpperCase()}
                        </span>
                      </div>
                      <div className="detail-item">
                        <label>Risk Score:</label>
                        <span>{(selectedAlert.score * 100).toFixed(1)}%</span>
                      </div>
                      <div className="detail-item">
                        <label>Detected:</label>
                        <span>{formatDate(selectedAlert.date)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="detail-section">
                    <h4>Description</h4>
                    <p>{selectedAlert.description}</p>
                    {selectedAlert.reasons && selectedAlert.reasons.length > 0 && (
                      <div>
                        <strong>Reasons:</strong>
                        <ul>
                          {selectedAlert.reasons.map((reason, idx) => (
                            <li key={idx}>{reason}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>

                  {selectedAlert.contractorName && (
                    <div className="detail-section">
                      <h4>Contractor Details</h4>
                      <div className="detail-grid">
                        <div className="detail-item">
                          <label>Name:</label>
                          <span>{selectedAlert.contractorName}</span>
                        </div>
                        {selectedAlert.email && (
                          <div className="detail-item">
                            <label>Email:</label>
                            <span>{selectedAlert.email}</span>
                          </div>
                        )}
                        {selectedAlert.contractorId && (
                          <div className="detail-item">
                            <label>Contractor ID:</label>
                            <span>#{selectedAlert.contractorId.slice(-6)}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {selectedAlert.tenderTitle && (
                    <div className="detail-section">
                      <h4>Tender Information</h4>
                      <div className="detail-grid">
                        <div className="detail-item">
                          <label>Tender:</label>
                          <span>{selectedAlert.tenderTitle}</span>
                        </div>
                        {selectedAlert.tenderId && (
                          <div className="detail-item">
                            <label>Tender ID:</label>
                            <span>#{selectedAlert.tenderId.slice(-6)}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {selectedAlert.bidAmount && (
                    <div className="detail-section">
                      <h4>Bid Information</h4>
                      <div className="detail-grid">
                        <div className="detail-item">
                          <label>Bid Amount:</label>
                          <span>{formatCurrency(selectedAlert.bidAmount)}</span>
                        </div>
                        {selectedAlert.averageAmount && (
                          <div className="detail-item">
                            <label>Average Amount:</label>
                            <span>{formatCurrency(selectedAlert.averageAmount)}</span>
                          </div>
                        )}
                        {selectedAlert.bidId && (
                          <div className="detail-item">
                            <label>Bid ID:</label>
                            <span>#{selectedAlert.bidId.slice(-6)}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {selectedAlert.bids && selectedAlert.bids.length > 0 && (
                    <div className="detail-section">
                      <h4>Related Bids ({selectedAlert.bids.length})</h4>
                      <div className="related-bids">
                        {selectedAlert.bids.slice(0, 5).map((bid, idx) => (
                          <div key={idx} className="related-bid-item">
                            <span>Bid #{bid._id?.slice(-6) || idx + 1}</span>
                            <span>{formatCurrency(bid.bidAmount)}</span>
                            <span className={`status-badge ${bid.status?.toLowerCase().replace(' ', '-')}`}>
                              {bid.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
              <div className="modal-footer">
                <button 
                  className="action-btn secondary"
                  onClick={() => {
                    setShowInvestigateModal(false);
                    setSelectedAlert(null);
                  }}
                >
                  Close
                </button>
                <button 
                  className="action-btn danger"
                  onClick={() => {
                    resolveAlert(selectedAlert.id);
                    setShowInvestigateModal(false);
                    setSelectedAlert(null);
                  }}
                >
                  <FiX /> Dismiss Alert
                </button>
                {selectedAlert.contractorId && (
                  <button 
                    className="action-btn primary"
                    onClick={() => {
                      setActiveTab('users');
                      setShowInvestigateModal(false);
                      setSelectedAlert(null);
                    }}
                  >
                    <FiUsers /> View Contractor
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
    </div>
  );
  };

  const SystemSettings = () => (
    <div className="system-settings">
      <h2>System Configuration</h2>
      <div className="settings-cards">
        <div className="setting-card">
          <FiSettings className="setting-icon" />
          <h3>AI Model Parameters</h3>
          <p>Configure XGBoost and K-Means thresholds</p>
          <button className="action-btn primary" onClick={() => setShowAISettings(true)}>Edit Settings</button>
        </div>
        <div className="setting-card">
          <FiShield className="setting-icon" />
          <h3>Security Policies</h3>
          <p>Manage KYC rules and authentication</p>
          <button className="action-btn primary" onClick={() => setShowSecuritySettings(true)}>Update Policies</button>
        </div>
        <div className="setting-card">
          <FiAlertTriangle className="setting-icon" />
          <h3>Fraud Detection</h3>
          <p>Set alert sensitivity levels</p>
          <button className="action-btn primary" onClick={() => setShowFraudSettings(true)}>Adjust Sensitivity</button>
        </div>
      </div>

      {/* AI Settings Modal */}
      {showAISettings && (
        <div className="modal-overlay">
          <div className="modal-content settings-modal">
            <div className="modal-header">
              <h3>AI Model Parameters</h3>
              <button className="modal-close" onClick={() => setShowAISettings(false)}>
                <FiX />
              </button>
            </div>
            <div className="modal-body">
              <div className="settings-form">
                <div className="form-group">
                  <label>XGBoost Threshold</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="1"
                    value={aiSettings.xgboostThreshold}
                    onChange={(e) => setAiSettings({...aiSettings, xgboostThreshold: parseFloat(e.target.value)})}
                  />
                  <small>Threshold for bid acceptance (0.0 - 1.0)</small>
                </div>

                <div className="form-group">
                  <label>K-Means Clusters</label>
                  <input
                    type="number"
                    min="2"
                    max="10"
                    value={aiSettings.kmeansClusters}
                    onChange={(e) => setAiSettings({...aiSettings, kmeansClusters: parseInt(e.target.value)})}
                  />
                  <small>Number of clusters for bid categorization</small>
                </div>

                <div className="form-group">
                  <label>Model Weight</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="1"
                    value={aiSettings.modelWeight}
                    onChange={(e) => setAiSettings({...aiSettings, modelWeight: parseFloat(e.target.value)})}
                  />
                  <small>Weight given to AI model predictions (0.0 - 1.0)</small>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label>Min Bid Amount</label>
                    <input
                      type="number"
                      value={aiSettings.minBidAmount}
                      onChange={(e) => setAiSettings({...aiSettings, minBidAmount: parseInt(e.target.value)})}
                    />
                  </div>
                  <div className="form-group">
                    <label>Max Bid Amount</label>
                    <input
                      type="number"
                      value={aiSettings.maxBidAmount}
                      onChange={(e) => setAiSettings({...aiSettings, maxBidAmount: parseInt(e.target.value)})}
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label>
                    <input
                      type="checkbox"
                      checked={aiSettings.enableAutoReject}
                      onChange={(e) => setAiSettings({...aiSettings, enableAutoReject: e.target.checked})}
                    />
                    Enable Auto-Reject
                  </label>
                  <small>Automatically reject bids below threshold</small>
                </div>

                {aiSettings.enableAutoReject && (
                  <div className="form-group">
                    <label>Auto-Reject Threshold</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      max="1"
                      value={aiSettings.autoRejectThreshold}
                      onChange={(e) => setAiSettings({...aiSettings, autoRejectThreshold: parseFloat(e.target.value)})}
                    />
                    <small>Bids below this score will be auto-rejected</small>
                  </div>
                )}

                <div className="form-row">
                  <div className="form-group">
                    <label>Learning Rate</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      max="1"
                      value={aiSettings.learningRate}
                      onChange={(e) => setAiSettings({...aiSettings, learningRate: parseFloat(e.target.value)})}
                    />
                  </div>
                  <div className="form-group">
                    <label>Max Depth</label>
                    <input
                      type="number"
                      min="3"
                      max="20"
                      value={aiSettings.maxDepth}
                      onChange={(e) => setAiSettings({...aiSettings, maxDepth: parseInt(e.target.value)})}
                    />
                  </div>
                  <div className="form-group">
                    <label>N Estimators</label>
                    <input
                      type="number"
                      min="50"
                      max="500"
                      value={aiSettings.nEstimators}
                      onChange={(e) => setAiSettings({...aiSettings, nEstimators: parseInt(e.target.value)})}
                    />
                  </div>
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button className="action-btn secondary" onClick={() => setShowAISettings(false)}>
                Cancel
              </button>
              <button className="action-btn primary" onClick={saveAISettings} disabled={settingsLoading}>
                {settingsLoading ? 'Saving...' : 'Save Settings'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Security Settings Modal */}
      {showSecuritySettings && (
        <div className="modal-overlay">
          <div className="modal-content settings-modal">
            <div className="modal-header">
              <h3>Security Policies</h3>
              <button className="modal-close" onClick={() => setShowSecuritySettings(false)}>
                <FiX />
              </button>
            </div>
            <div className="modal-body">
              <div className="settings-form">
                <div className="form-group">
                  <label>
                    <input
                      type="checkbox"
                      checked={securitySettings.requireKYC}
                      onChange={(e) => setSecuritySettings({...securitySettings, requireKYC: e.target.checked})}
                    />
                    Require KYC Verification
                  </label>
                  <small>All contractors must complete KYC verification</small>
                </div>

                {securitySettings.requireKYC && (
                  <div className="form-group">
                    <label>Required KYC Documents</label>
                    <div className="checkbox-group">
                      {['license', 'registration', 'insurance', 'tax', 'bank'].map(doc => (
                        <label key={doc} className="checkbox-label">
                          <input
                            type="checkbox"
                            checked={securitySettings.kycDocuments.includes(doc)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSecuritySettings({
                                  ...securitySettings,
                                  kycDocuments: [...securitySettings.kycDocuments, doc]
                                });
                              } else {
                                setSecuritySettings({
                                  ...securitySettings,
                                  kycDocuments: securitySettings.kycDocuments.filter(d => d !== doc)
                                });
                              }
                            }}
                          />
                          {doc.charAt(0).toUpperCase() + doc.slice(1)}
                        </label>
                      ))}
                    </div>
                  </div>
                )}

                <h4>Password Policy</h4>
                <div className="form-group">
                  <label>Minimum Password Length</label>
                  <input
                    type="number"
                    min="6"
                    max="32"
                    value={securitySettings.minPasswordLength}
                    onChange={(e) => setSecuritySettings({...securitySettings, minPasswordLength: parseInt(e.target.value)})}
                  />
                </div>

                <div className="form-group">
                  <label>
                    <input
                      type="checkbox"
                      checked={securitySettings.requireSpecialChar}
                      onChange={(e) => setSecuritySettings({...securitySettings, requireSpecialChar: e.target.checked})}
                    />
                    Require Special Characters
                  </label>
                </div>

                <div className="form-group">
                  <label>
                    <input
                      type="checkbox"
                      checked={securitySettings.requireNumbers}
                      onChange={(e) => setSecuritySettings({...securitySettings, requireNumbers: e.target.checked})}
                    />
                    Require Numbers
                  </label>
                </div>

                <div className="form-group">
                  <label>
                    <input
                      type="checkbox"
                      checked={securitySettings.requireUppercase}
                      onChange={(e) => setSecuritySettings({...securitySettings, requireUppercase: e.target.checked})}
                    />
                    Require Uppercase Letters
                  </label>
                </div>

                <h4>Session & Authentication</h4>
                <div className="form-group">
                  <label>Session Timeout (minutes)</label>
                  <input
                    type="number"
                    min="5"
                    max="480"
                    value={securitySettings.sessionTimeout}
                    onChange={(e) => setSecuritySettings({...securitySettings, sessionTimeout: parseInt(e.target.value)})}
                  />
                </div>

                <div className="form-group">
                  <label>Max Login Attempts</label>
                  <input
                    type="number"
                    min="3"
                    max="10"
                    value={securitySettings.maxLoginAttempts}
                    onChange={(e) => setSecuritySettings({...securitySettings, maxLoginAttempts: parseInt(e.target.value)})}
                  />
                </div>

                <div className="form-group">
                  <label>Account Lockout Duration (minutes)</label>
                  <input
                    type="number"
                    min="5"
                    max="60"
                    value={securitySettings.lockoutDuration}
                    onChange={(e) => setSecuritySettings({...securitySettings, lockoutDuration: parseInt(e.target.value)})}
                  />
                </div>

                <h4>Verification</h4>
                <div className="form-group">
                  <label>
                    <input
                      type="checkbox"
                      checked={securitySettings.twoFactorAuth}
                      onChange={(e) => setSecuritySettings({...securitySettings, twoFactorAuth: e.target.checked})}
                    />
                    Enable Two-Factor Authentication
                  </label>
                </div>

                <div className="form-group">
                  <label>
                    <input
                      type="checkbox"
                      checked={securitySettings.emailVerification}
                      onChange={(e) => setSecuritySettings({...securitySettings, emailVerification: e.target.checked})}
                    />
                    Require Email Verification
                  </label>
                </div>

                <div className="form-group">
                  <label>
                    <input
                      type="checkbox"
                      checked={securitySettings.phoneVerification}
                      onChange={(e) => setSecuritySettings({...securitySettings, phoneVerification: e.target.checked})}
                    />
                    Require Phone Verification
                  </label>
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button className="action-btn secondary" onClick={() => setShowSecuritySettings(false)}>
                Cancel
              </button>
              <button className="action-btn primary" onClick={saveSecuritySettings} disabled={settingsLoading}>
                {settingsLoading ? 'Saving...' : 'Save Settings'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Fraud Detection Settings Modal */}
      {showFraudSettings && (
        <div className="modal-overlay">
          <div className="modal-content settings-modal">
            <div className="modal-header">
              <h3>Fraud Detection Settings</h3>
              <button className="modal-close" onClick={() => setShowFraudSettings(false)}>
                <FiX />
              </button>
            </div>
            <div className="modal-body">
              <div className="settings-form">
                <div className="form-group">
                  <label>Sensitivity Level</label>
                  <select
                    value={fraudSettings.sensitivityLevel}
                    onChange={(e) => setFraudSettings({...fraudSettings, sensitivityLevel: e.target.value})}
                  >
                    <option value="low">Low - Fewer alerts, higher threshold</option>
                    <option value="medium">Medium - Balanced detection</option>
                    <option value="high">High - More alerts, lower threshold</option>
                  </select>
                  <small>Overall sensitivity for fraud detection</small>
                </div>

                <h4>Detection Thresholds</h4>
                <div className="form-group">
                  <label>Bid Rigging Threshold</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="1"
                    value={fraudSettings.bidRiggingThreshold}
                    onChange={(e) => setFraudSettings({...fraudSettings, bidRiggingThreshold: parseFloat(e.target.value)})}
                  />
                  <small>Threshold for detecting bid rigging patterns (0.0 - 1.0)</small>
                </div>

                <div className="form-group">
                  <label>Fake Account Threshold</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="1"
                    value={fraudSettings.fakeAccountThreshold}
                    onChange={(e) => setFraudSettings({...fraudSettings, fakeAccountThreshold: parseFloat(e.target.value)})}
                  />
                  <small>Threshold for detecting fake accounts (0.0 - 1.0)</small>
                </div>

                <div className="form-group">
                  <label>Suspicious Activity Threshold</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="1"
                    value={fraudSettings.suspiciousActivityThreshold}
                    onChange={(e) => setFraudSettings({...fraudSettings, suspiciousActivityThreshold: parseFloat(e.target.value)})}
                  />
                  <small>Threshold for general suspicious activity (0.0 - 1.0)</small>
                </div>

                <h4>Automation</h4>
                <div className="form-group">
                  <label>
                    <input
                      type="checkbox"
                      checked={fraudSettings.enableRealTimeAlerts}
                      onChange={(e) => setFraudSettings({...fraudSettings, enableRealTimeAlerts: e.target.checked})}
                    />
                    Enable Real-Time Alerts
                  </label>
                  <small>Send alerts immediately when fraud is detected</small>
                </div>

                <div className="form-group">
                  <label>
                    <input
                      type="checkbox"
                      checked={fraudSettings.autoFlagBids}
                      onChange={(e) => setFraudSettings({...fraudSettings, autoFlagBids: e.target.checked})}
                    />
                    Auto-Flag Suspicious Bids
                  </label>
                  <small>Automatically flag bids that exceed threshold</small>
                </div>

                {fraudSettings.autoFlagBids && (
                  <div className="form-group">
                    <label>Flag Threshold</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      max="1"
                      value={fraudSettings.flagThreshold}
                      onChange={(e) => setFraudSettings({...fraudSettings, flagThreshold: parseFloat(e.target.value)})}
                    />
                    <small>Bids above this score will be automatically flagged</small>
                  </div>
                )}

                <div className="form-group">
                  <label>Review Required Threshold</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="1"
                    value={fraudSettings.reviewRequiredThreshold}
                    onChange={(e) => setFraudSettings({...fraudSettings, reviewRequiredThreshold: parseFloat(e.target.value)})}
                  />
                  <small>Bids above this score require manual review</small>
                </div>

                <div className="form-group">
                  <label>
                    <input
                      type="checkbox"
                      checked={fraudSettings.enableMLDetection}
                      onChange={(e) => setFraudSettings({...fraudSettings, enableMLDetection: e.target.checked})}
                    />
                    Enable ML-Based Detection
                  </label>
                  <small>Use machine learning models for fraud detection</small>
                </div>

                <h4>Notifications</h4>
                <div className="form-group">
                  <label>Alert Email</label>
                  <input
                    type="email"
                    value={fraudSettings.alertEmail}
                    onChange={(e) => setFraudSettings({...fraudSettings, alertEmail: e.target.value})}
                    placeholder="admin@example.com"
                  />
                  <small>Email address for fraud alerts</small>
                </div>

                <div className="form-group">
                  <label>
                    <input
                      type="checkbox"
                      checked={fraudSettings.alertSMS}
                      onChange={(e) => setFraudSettings({...fraudSettings, alertSMS: e.target.checked})}
                    />
                    Enable SMS Alerts
                  </label>
                  <small>Send SMS notifications for critical fraud alerts</small>
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button className="action-btn secondary" onClick={() => setShowFraudSettings(false)}>
                Cancel
              </button>
              <button className="action-btn primary" onClick={saveFraudSettings} disabled={settingsLoading}>
                {settingsLoading ? 'Saving...' : 'Save Settings'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  const StatCard = ({ icon, title, value, change, warning = false }) => (
    <div className="stat-card">
      <div className="stat-icon">{icon}</div>
      <div className="stat-info">
        <h3>{title}</h3>
        <p className="stat-value">{value}</p>
        <p className={`stat-change ${warning ? 'warning' : ''}`}>{change}</p>
      </div>
    </div>
  );

  const handleLogout = () => {
    localStorage.removeItem('adminToken');
    window.location.href = '/login';
  };

  return (
    <div className={`admin-container ${darkMode ? 'dark' : 'light'}`}>
      {/* Notification Bell */}
      <div style={{ position: 'fixed', top: 20, right: 30, zIndex: 1000 }}>
        <div style={{ position: 'relative', display: 'inline-block' }}>
          <FaBell
            size={28}
            style={{ cursor: 'pointer', color: notifications.length > 0 ? '#4caf50' : '#888' }}
            onClick={() => setShowNotifications(v => !v)}
            title="Notifications"
          />
          {notifications.length > 0 && (
            <span style={{
              position: 'absolute',
              top: -6,
              right: -6,
              background: '#f44336',
              color: 'white',
              borderRadius: '50%',
              padding: '2px 7px',
              fontSize: 12,
              fontWeight: 'bold',
            }}>{notifications.length}</span>
          )}
          {showNotifications && (
            <div style={{
              position: 'absolute',
              top: 36,
              right: 0,
              background: 'white',
              border: '1px solid #ddd',
              borderRadius: 8,
              boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
              minWidth: 260,
              maxWidth: 320,
              maxHeight: 300,
              overflowY: 'auto',
              zIndex: 1001,
            }}>
              <div style={{ padding: '10px 16px', borderBottom: '1px solid #eee', fontWeight: 'bold' }}>
                Notifications
                <button style={{ float: 'right', border: 'none', background: 'none', cursor: 'pointer', color: '#888' }} onClick={() => setNotifications([])} title="Clear all">×</button>
              </div>
              {notifications.length === 0 ? (
                <div style={{ padding: 16, color: '#888' }}>No notifications</div>
              ) : (
                notifications.slice().reverse().map((n, idx) => (
                  <div key={idx} style={{ padding: '10px 16px', borderBottom: '1px solid #f5f5f5', fontSize: 15 }}>
                    <div>{n.message}</div>
                    {n.timestamp && (
                      <div style={{ fontSize: 12, color: '#aaa', marginTop: 2 }}>
                        {new Date(n.timestamp).toLocaleString()}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      {/* Sidebar Navigation */}
      <div className="admin-sidebar">
        <div className="sidebar-header">
          <h2>Ghar Nirman</h2>
          <span>Admin Portal</span>
        </div>

        <div className="sidebar-menu">
          <div 
            className={`menu-item ${activeTab === 'dashboard' ? 'active' : ''}`}
            onClick={() => setActiveTab('dashboard')}
          >
            <FiHome /> Dashboard
          </div>

          <div 
            className={`menu-item ${activeTab === 'users' ? 'active' : ''}`}
            onClick={() => setActiveTab('users')}
          >
            <FiUsers /> Contractor Management
          </div>

          <div 
            className={`menu-item ${activeTab === 'bids' ? 'active' : ''}`}
            onClick={() => setActiveTab('bids')}
          >
            <FiBriefcase /> Bid Management
          </div>

          <div 
            className={`menu-item ${activeTab === 'fraud' ? 'active' : ''}`}
            onClick={() => setActiveTab('fraud')}
          >
            <FiShield /> Fraud Detection
          </div>

          <div 
            className={`menu-item ${activeTab === 'settings' ? 'active' : ''}`}
            onClick={() => setActiveTab('settings')}
          >
            <FiSettings /> System Settings
          </div>
        </div>

        <div className="sidebar-footer">
          <button 
            className="theme-toggle" 
            onClick={() => setDarkMode(!darkMode)}
          >
            {darkMode ? '☀ Light Mode' : '🌙 Dark Mode'}
          </button>
          <button className="logout-btn" onClick={handleLogout}>
            <FiLogOut /> Logout
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="admin-main">
        {activeTab === 'dashboard' && <DashboardOverview />}
        {activeTab === 'users' && <UserManagement />}
        {activeTab === 'bids' && <BidMonitoring />}
        {activeTab === 'fraud' && <FraudDetection />}
        {activeTab === 'settings' && <SystemSettings />}
      </div>
    </div>
  );
};

export default AdminDashboard;