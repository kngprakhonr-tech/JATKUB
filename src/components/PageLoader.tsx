import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { Gamepad2 } from 'lucide-react';

export default function PageLoader() {
  const location = useLocation();
  const [show, setShow] = useState(false);
  const isFirst = useRef(true);

  useEffect(() => {
    if (isFirst.current) {
      isFirst.current = false;
      return;
    }
    setShow(true);
    const t = setTimeout(() => setShow(false), 550);
    return () => clearTimeout(t);
  }, [location.pathname]);

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          key="page-loader"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 z-[500] bg-brand-dark flex flex-col items-center justify-center gap-8"
        >
          {/* Glow background */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="w-72 h-72 bg-brand-primary/10 rounded-full blur-[80px]" />
          </div>

          {/* Logo */}
          <motion.div
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.25, ease: [0.34, 1.56, 0.64, 1] }}
            className="relative flex flex-col items-center gap-3"
          >
            <div className="w-20 h-20 bg-brand-primary rounded-[20px] flex items-center justify-center shadow-[0_0_40px_rgba(0,212,255,0.35)]">
              <Gamepad2 className="w-10 h-10 text-brand-dark" />
            </div>
            <span className="text-2xl font-display font-black tracking-tighter text-white">
              JATKUBX
            </span>
          </motion.div>

          {/* Loading dots */}
          <div className="flex items-center gap-2">
            {[0, 1, 2].map(i => (
              <motion.div
                key={i}
                className="w-2 h-2 rounded-full bg-brand-primary"
                animate={{ scale: [1, 1.6, 1], opacity: [0.35, 1, 0.35] }}
                transition={{
                  duration: 0.7,
                  repeat: Infinity,
                  delay: i * 0.15,
                  ease: 'easeInOut',
                }}
              />
            ))}
          </div>

          {/* Top progress bar */}
          <motion.div
            className="fixed top-0 left-0 h-[2px] bg-brand-primary shadow-[0_0_8px_rgba(0,212,255,0.8)]"
            initial={{ width: '0%' }}
            animate={{ width: '85%' }}
            transition={{ duration: 0.45, ease: 'easeOut' }}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

