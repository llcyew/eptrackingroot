import { motion, AnimatePresence } from 'framer-motion';
import { X, Warning } from '@phosphor-icons/react';

export const ErrorToast = ({ message, onDismiss }) => {
  return (
    <AnimatePresence>
      {message && (
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -20 }}
          className="fixed top-6 right-6 z-[100] max-w-sm"
        >
          <div className="bento-card border-l-[4px] border-rose-500 bg-rose-50 p-4 flex items-start gap-3">
            <Warning size={20} weight="bold" className="text-rose-600 flex-shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="text-sm font-bold text-rose-900">{message}</p>
            </div>
            <button
              onClick={onDismiss}
              className="text-rose-400 hover:text-rose-600 transition-colors flex-shrink-0"
            >
              <X size={18} weight="bold" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
