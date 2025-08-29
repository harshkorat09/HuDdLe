import { FaEnvelope, FaPhone, FaHeadset, FaFacebook, FaTwitter, FaInstagram } from "react-icons/fa";

export default function Footer() {
  return (
    <footer className="w-full bg-gradient-to-br from-blue-100 via-purple-100 to-pink-100 text-blue-900 py-10 mt-8 border-t-4 border-blue-200 shadow-xl rounded-t-3xl backdrop-blur-lg">
      <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between px-8 gap-8">
        <div className="flex flex-col items-start">
          <div className="font-extrabold text-2xl tracking-wide mb-1 text-blue-700">Huddle</div>
          <div className="text-sm text-blue-600 mb-2">Empowering events, teams, and communities.</div>
          <div className="flex gap-3 mt-2">
            <a href="https://facebook.com" target="_blank" rel="noopener noreferrer"><FaFacebook className="w-5 h-5 hover:text-blue-500" /></a>
            <a href="https://twitter.com" target="_blank" rel="noopener noreferrer"><FaTwitter className="w-5 h-5 hover:text-blue-500" /></a>
            <a href="https://instagram.com" target="_blank" rel="noopener noreferrer"><FaInstagram className="w-5 h-5 hover:text-pink-500" /></a>
          </div>
        </div>
        <div className="text-sm flex flex-col items-start md:items-end gap-3">
          <div className="flex items-center gap-2">
            <FaEnvelope className="text-blue-500" />
            <span className="font-semibold">Admin:</span>
            <span>admin@huddle.com</span>
          </div>
          <div className="flex items-center gap-2">
            <FaPhone className="text-blue-500" />
            <span className="font-semibold">Phone:</span>
            <span>+91 98765 43210</span>
          </div>
          <div className="flex items-center gap-2">
            <FaHeadset className="text-purple-500" />
            <span className="font-semibold">Support:</span>
            <span>support@huddle.com</span>
          </div>
        </div>
      </div>
      <div className="border-t border-blue-200 mt-8 pt-4 text-center text-xs text-blue-500">
        &copy; {new Date().getFullYear()} Huddle. All rights reserved.
      </div>
    </footer>
  );
}