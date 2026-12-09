import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { useLocation } from 'react-router-dom';
import { getApiBase } from '../../utils/apiBase';

const MaintenancePrompt = () => {
    const [isMaintenance, setIsMaintenance] = useState(false);
    const [loading, setLoading] = useState(true);
    const location = useLocation();

    // Checked when the app opens, then every minute while it is on screen (every 15 seconds while the maintenance
    // screen shows, so it goes away soon after), and again when the learner comes back to the app. It used to ask
    // every 10 seconds the whole time the app was open, with a new link each time (nothing could be reused).
    useEffect(() => {
        let timer = null;
        let alive = true;
        let on = false;
        const schedule = () => {
            clearTimeout(timer);
            if (alive && !document.hidden) timer = setTimeout(checkMaintenance, on ? 15000 : 60000);
        };
        const checkMaintenance = async () => {
            try {
                const response = await axios.get(`${getApiBase()}/api/settings/maintenance_mode`);
                // Assume it can be a string "true" or boolean true depending on how it was saved
                on = Boolean(response.data && (response.data.value === true || response.data.value === 'true'));
                if (alive) setIsMaintenance(on);
            } catch (error) {
                // Backend unreachable: fail open (the app's own error screens handle a server that is down)
            } finally {
                if (alive) setLoading(false);
                schedule();
            }
        };
        const onVisible = () => { if (document.hidden) clearTimeout(timer); else checkMaintenance(); };

        checkMaintenance();
        document.addEventListener('visibilitychange', onVisible);
        return () => { alive = false; clearTimeout(timer); document.removeEventListener('visibilitychange', onVisible); };
    }, []);

    // Never block the admin panel
    if (location.pathname.startsWith('/admin')) return null;

    if (loading || !isMaintenance) return null;

    return (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/80 backdrop-blur-sm p-6">
            <div className="bg-[#1a1a2e] border border-orange-500/30 rounded-2xl p-8 max-w-sm w-full text-center shadow-2xl">
                <div className="w-20 h-20 bg-orange-500/10 rounded-full flex items-center justify-center mx-auto mb-6">
                    <svg className="w-10 h-10 text-orange-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                </div>

                <h2 className="text-2xl font-bold text-white mb-3">Under Maintenance</h2>
                <p className="text-gray-400 mb-6">
                    HoshiYaar is currently undergoing scheduled maintenance. We'll be back shortly. Thank you for your patience!
                </p>
                
                <div className="mt-4 flex justify-center space-x-2">
                    <div className="w-2 h-2 bg-orange-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                    <div className="w-2 h-2 bg-orange-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                    <div className="w-2 h-2 bg-orange-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                </div>
            </div>
        </div>
    );
};

export default MaintenancePrompt;
