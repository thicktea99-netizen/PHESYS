// src/components/TopBar.tsx
import { useState, useEffect } from 'react';
import { Siren } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { readSelection } from '../lib/selection';
import EmergencyModal from './EmergencyModal';
import { useAuth } from '../auth/AuthContext';
import { LogOut } from 'lucide-react';
import '../styles/TopBar.css';

// Greeting based on the hour of the day (uses the device clock)
function getGreeting(date: Date) {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) return 'Good morning';
  if (hour >= 12 && hour < 17) return 'Good afternoon';
  if (hour >= 17 && hour < 21) return 'Good evening';
  return 'Working late'; // 21:00 - 04:59
}

export default function TopBar() {
  const { signOut, user } = useAuth();
  const [isEmergencyModalOpen, setIsEmergencyModalOpen] = useState(false);
  const [emergencyContacts, setEmergencyContacts] = useState<any[]>([]);
  const [emergencyInfo, setEmergencyInfo] = useState({ 
    assemblyPoint: '', 
    hospital: '', 
    hospitalPhone: '', 
    firstAider: false 
  });

  // Header info: officer, project and site
  const [headerInfo, setHeaderInfo] = useState({
    officerName: '',
    companyName: '',
    projectName: '',
    siteLabel: 'All Sites'
  });

  // Current time, refreshed every minute so the greeting and date stay correct
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    let latest = 0; // ignore slow responses from an earlier selection
    const fetchHeaderData = async () => {
      const request = ++latest;
      const { project: selectedProject, site: selectedSite } = readSelection();

      // Fetch global emergency contacts
      const { data: contacts } = await supabase.from('emergency_contacts').select('*').order('service_type');
      if (contacts) setEmergencyContacts(contacts);

      // Fetch the emergency info for the selected site (or first active site if 'All')
      let query = supabase.from('sites').select('*').eq('status', 'active');
      if (selectedSite !== 'All') {
        query = query.eq('name', selectedSite);
      } else {
        if (selectedProject !== 'All') query = query.eq('project_id', selectedProject);
        query = query.limit(1);
      }

      const { data: sites } = await query;

      let projectId = selectedProject !== 'All' ? selectedProject : '';

      const site = sites?.[0];
      // Always set this, so a previous site's details never linger
      if (request === latest) {
        setEmergencyInfo({
          assemblyPoint: site?.assembly_point || '',
          hospital: site?.hospital_name || '',
          hospitalPhone: site?.hospital_phone || '',
          firstAider: site?.first_aider_present || false
        });
      }
      if (selectedSite !== 'All' && site?.project_id) projectId = site.project_id;

      let projectName = '';
      if (projectId) {
        const { data: project } = await supabase
          .from('projects')
          .select('project_name')
          .eq('id', projectId)
          .maybeSingle();
        projectName = project?.project_name || '';
      }

      // Officer and company details come from Settings > Company Profile
      const { data: profile } = await supabase
        .from('company_profile')
        .select('company_name, officer_name')
        .limit(1)
        .maybeSingle();

      // The sites in the current selection, shown under the title
      let siteNames = [selectedSite];
      if (selectedSite === 'All') {
        let namesQuery = supabase.from('sites').select('name').eq('status', 'active').order('name');
        if (selectedProject !== 'All') namesQuery = namesQuery.eq('project_id', selectedProject);
        const { data: names } = await namesQuery;
        siteNames = (names || []).map((s) => s.name);
      }

      if (request !== latest) return;
      setHeaderInfo({
        officerName: profile?.officer_name || '',
        companyName: profile?.company_name || '',
        projectName,
        siteLabel: siteNames.join(', ') || 'No sites yet'
      });
    };
    fetchHeaderData();

    // Re-fetch when the site changes: 'storage' covers other tabs,
    // 'siteChanged' is fired by the Dashboard in the same tab
    const handleSiteChange = () => {
      fetchHeaderData();
    };
    window.addEventListener('storage', handleSiteChange);
    window.addEventListener('siteChanged', handleSiteChange);
    return () => {
      window.removeEventListener('storage', handleSiteChange);
      window.removeEventListener('siteChanged', handleSiteChange);
    };
  }, []);

  const greeting = getGreeting(now);
  const dateText = now.toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
  const title = headerInfo.projectName || headerInfo.companyName || 'HSE Management System';

  const handleSignOut = async () => {
    try {
      await signOut();
    } catch (error: unknown) {
      alert(error instanceof Error ? error.message : 'Unable to sign out.');
    }
  };

  return (
    <>
      <header className="topbar">
        <div className="topbar-left">
          <h2 title={title}>{title}</h2>
          <p className="topbar-meta topbar-sites" title={headerInfo.siteLabel}>{headerInfo.siteLabel}</p>
        </div>
        <div className="topbar-center">
          <p className="topbar-greeting">
            {greeting}{headerInfo.officerName ? `, ${headerInfo.officerName}` : ''}
          </p>
          <p className="topbar-meta">{dateText}</p>
        </div>
        <div className="topbar-right">
          <button 
            className="emergency-bell" 
            onClick={() => setIsEmergencyModalOpen(true)}
          >
            <Siren size={22} />
            <span className="emergency-dot"></span>
            <span className="tooltip-text">Emergency Info</span>
          </button>
          {user && (
            <button
              type="button"
              className="topbar-signout"
              onClick={() => void handleSignOut()}
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut size={18} />
            </button>
          )}
        </div>
      </header>

      <EmergencyModal 
        isOpen={isEmergencyModalOpen} 
        onClose={() => setIsEmergencyModalOpen(false)}
        contacts={emergencyContacts}
        assemblyPoint={emergencyInfo.assemblyPoint}
        hospital={emergencyInfo.hospital}
        hospitalPhone={emergencyInfo.hospitalPhone}
        firstAider={emergencyInfo.firstAider}
      />
    </>
  );
}