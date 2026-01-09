import React, { useEffect, useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import "./Navbar.css";
import logo from "../../assets/logo.png";

const Navbar = () => {
  const [sticky, setSticky] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const handleScroll = () => {
      setSticky(window.scrollY > 50);
    };

    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const handleHomeClick = (e) => {
    if (location.pathname !== "/") {
      e.preventDefault();
      navigate("/");
      // Scroll to top after navigation
      setTimeout(() => {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }, 100);
    } else {
      // If already on home page, scroll to top
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleServicesClick = (e) => {
    if (location.pathname !== "/") {
      e.preventDefault();
      navigate("/");
      // Wait for navigation then scroll
      setTimeout(() => {
        const element = document.getElementById("program");
        if (element) {
          element.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      }, 100);
    }
  };

  const handleContactClick = (e) => {
    if (location.pathname !== "/") {
      e.preventDefault();
      navigate("/");
      // Wait for navigation then scroll
      setTimeout(() => {
        const element = document.getElementById("contact");
        if (element) {
          element.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      }, 100);
    }
  };

  return (
    <nav className={`container ${sticky ? "dark-nav" : ""}`}>
      <Link to="/">
        <img src={logo} alt="Company Logo" className="logo" />
      </Link>
      <ul>
        <li>
          <span className="nav-link" onClick={(e) => {
            e.preventDefault();
            if(location.pathname === "/") {
              window.scrollTo({ top: 0, behavior: "smooth" });
            } else {
              navigate("/");
              setTimeout(() => { window.location.hash = "#hero"; }, 10);
            }
          }}>
            Home
          </span>
        </li>
        <li>
          <span className="nav-link" onClick={(e) => {
            e.preventDefault();
            if(location.pathname === "/") {
              const el = document.getElementById("program");
              if(el) el.scrollIntoView({ behavior: "smooth" });
            } else {
              navigate("/");
              setTimeout(() => { window.location.hash = "#program"; }, 10);
            }
          }}>
            Our Services
          </span>
        </li>
        <li>
          <span className="nav-link" onClick={(e) => {
            e.preventDefault();
            if(location.pathname === "/") {
              const el = document.getElementById("contact");
              if(el) el.scrollIntoView({ behavior: "smooth" });
            } else {
              navigate("/");
              setTimeout(() => { window.location.hash = "#contact"; }, 10);
            }
          }}>
            Contact Us
          </span>
        </li>
        <li>
          <button className="btn" onClick={() => navigate("/login")}>Login/Signup</button>
        </li>
      </ul>
    </nav>
  );
};

export default Navbar;
