import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

/**
 * ToastManager - Centralized toast system with deduplication
 * Prevents toast spam by grouping identical error messages
 */
const toastDedupe = new Map(); // message -> last shown timestamp
const DEDUPE_WINDOW = 30 * 1000; // 30 seconds

/**
 * Show toast with deduplication
 * @param {String} message - Toast message
 * @param {String} type - 'success' | 'error' | 'info' | 'warning'
 * @param {Object} options - Additional toast options
 */
export function showToast(message, type = 'info', options = {}) {
  const now = Date.now();
  const lastShown = toastDedupe.get(message);

  // Check if same message was shown recently
  if (lastShown && (now - lastShown) < DEDUPE_WINDOW) {
    // Don't show duplicate toast
    return;
  }

  // Update last shown timestamp
  toastDedupe.set(message, now);

  // Clean up old entries periodically
  if (toastDedupe.size > 100) {
    for (const [msg, timestamp] of toastDedupe.entries()) {
      if (now - timestamp > DEDUPE_WINDOW * 2) {
        toastDedupe.delete(msg);
      }
    }
  }

  // Show toast based on type
  const toastOptions = {
    position: 'top-right',
    autoClose: type === 'error' ? 5000 : 3000,
    hideProgressBar: false,
    closeOnClick: true,
    pauseOnHover: true,
    draggable: true,
    ...options
  };

  switch (type) {
    case 'success':
      toast.success(message, toastOptions);
      break;
    case 'error':
      toast.error(message, toastOptions);
      break;
    case 'warning':
      toast.warning(message, toastOptions);
      break;
    case 'info':
    default:
      toast.info(message, toastOptions);
      break;
  }
}

/**
 * ToastManager component - renders ToastContainer
 */
export default function ToastManager() {
  return (
    <ToastContainer
      position="top-right"
      autoClose={3000}
      hideProgressBar={false}
      newestOnTop={false}
      closeOnClick
      rtl={false}
      pauseOnFocusLoss
      draggable
      pauseOnHover
      theme="dark"
      style={{
        fontSize: '14px'
      }}
    />
  );
}

