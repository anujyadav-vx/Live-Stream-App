import { Link, useNavigate } from "react-router-dom";

function Navbar({ user, onLogout }) {
  const navigate = useNavigate();

  const handleLogoutClick = () => {
    onLogout();
    navigate("/login");
  };

  return (
    <nav className="navbar">
      <Link to="/" className="navbar-brand">
        Lumet
      </Link>
      <div className="nav-links">
        <Link to="/">Streams</Link>
        {user ? (
          <>
            <Link to="/start-stream">Go Live</Link>
            <Link to="/payments">Payments</Link>
            <span className="nav-user">Hi, {user.name}</span>
            <button
              onClick={handleLogoutClick}
              className="btn btn-secondary btn-sm"
            >
              Logout
            </button>
          </>
        ) : (
          <>
            <Link to="/login">Login</Link>
            <Link to="/register">Register</Link>
          </>
        )}
      </div>
    </nav>
  );
}

export default Navbar;
