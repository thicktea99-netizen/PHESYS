// src/pages/InspectionReport.tsx
import { useState, useEffect } from 'react';
import { ArrowLeft, Printer, FileSpreadsheet } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  fetchReportData,
  generateExecutiveSummary,
  generateRecommendations,
  formatPeriodLabel,
  type ReportData,
} from '../lib/reportData';
import { exportInspectionReportToExcel } from '../lib/excelExport';

import ReportHeader from '../components/report/inspection/ReportHeader';
import ReportExecutiveSummary from '../components/report/inspection/ReportExecutiveSummary';
import ReportKpiTable from '../components/report/inspection/ReportKpiTable';
import ReportCharts from '../components/report/inspection/ReportCharts';
import ReportClosedLoop from '../components/report/inspection/ReportClosedLoop';
import ReportEvidence from '../components/report/inspection/ReportEvidence';
import ReportRecommendations from '../components/report/inspection/ReportRecommendations';
import ReportApprovedBy from '../components/report/inspection/ReportApprovedBy';



import LoadingState from '../components/LoadingState';
import '../styles/InspectionReport.css';

interface SectionToggles {
  summary: boolean;
  kpis: boolean;
  charts: boolean;
  closedLoop: boolean;
  evidence: boolean;
  recommendations: boolean;
  approvedBy: boolean;
}

export default function InspectionReport() {
  

  const [data, setData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  // Editable section content
  const [summary, setSummary] = useState('');
  const [recommendations, setRecommendations] = useState('');
  const [preparedBy, setPreparedBy] = useState('');
  const [approvedName, setApprovedName] = useState('');
  const [approvedRole, setApprovedRole] = useState('');
  const [approvedDate, setApprovedDate] = useState(new Date().toISOString().split('T')[0]);

  // Section toggles — all on by default
  const [toggles, setToggles] = useState<SectionToggles>({
    summary: true,
    kpis: true,
    charts: true,
    closedLoop: true,
    evidence: true,
    recommendations: true,
    approvedBy: true,
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const reportData = await fetchReportData();
      setData(reportData);
      setSummary(generateExecutiveSummary(reportData));
      setRecommendations(generateRecommendations(reportData));
      setApprovedName(reportData.companyOfficer);
      setApprovedRole(reportData.companyOfficerRole);
    } catch (err: any) {
      alert('Error loading report data: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const toggleSection = (key: keyof SectionToggles) => {
    setToggles(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const handlePrint = () => {
    window.print();
  };

  const handleExportExcel = async () => {
    if (!data) return;
    setExporting(true);
    try {
      await exportInspectionReportToExcel({
        data,
        summary,
        recommendations,
        preparedBy,
        approvedName,
        approvedRole,
        approvedDate,
        toggles,
      });
    } catch (err: any) {
      alert('Error exporting Excel: ' + err.message);
    } finally {
      setExporting(false);
    }
  };

  if (loading) return <LoadingState message="Loading report data..." />;
  if (!data) return <div className="loading-state">Failed to load report.</div>;

  return (
    <div className="report-page-wrapper">
      {/* ---- Toolbar (hidden in print) ---- */}
      <div className="report-toolbar">
        <div className="report-toolbar-left">
          <Link to="/inspections" className="back-link"><ArrowLeft size={24} /></Link>
          <div>
            <h1>Inspection Report</h1>
            <p className="page-subtitle">{formatPeriodLabel(data.period)}</p>
          </div>
        </div>
        <div className="report-toolbar-actions">
          <button type="button" className="btn-secondary" onClick={handlePrint}>
            <Printer size={16} /> Print / Save as PDF
          </button>
          <button type="button" className="btn-primary" onClick={handleExportExcel} disabled={exporting}>
            <FileSpreadsheet size={16} /> {exporting ? 'Exporting...' : 'Download Excel'}
          </button>
        </div>
      </div>

      {/* ---- Section toggles (hidden in print) ---- */}
      <div className="report-toggles">
        <span className="report-toggles-label">Include sections:</span>
        <label className="report-toggle-item">
          <input type="checkbox" checked={toggles.summary} onChange={() => toggleSection('summary')} />
          Executive Summary
        </label>
        <label className="report-toggle-item">
          <input type="checkbox" checked={toggles.kpis} onChange={() => toggleSection('kpis')} />
          KPIs
        </label>
        <label className="report-toggle-item">
          <input type="checkbox" checked={toggles.charts} onChange={() => toggleSection('charts')} />
          Charts
        </label>
        <label className="report-toggle-item">
          <input type="checkbox" checked={toggles.closedLoop} onChange={() => toggleSection('closedLoop')} />
          Closed Loop
        </label>
        <label className="report-toggle-item">
          <input type="checkbox" checked={toggles.evidence} onChange={() => toggleSection('evidence')} />
          Evidence
        </label>
        <label className="report-toggle-item">
          <input type="checkbox" checked={toggles.recommendations} onChange={() => toggleSection('recommendations')} />
          Recommendations
        </label>
        <label className="report-toggle-item">
          <input type="checkbox" checked={toggles.approvedBy} onChange={() => toggleSection('approvedBy')} />
          Approved By
        </label>
      </div>

      {/* ---- Prepared By field (hidden in print) ---- */}
      <div className="report-prepared-by">
        <label>Prepared By:</label>
        <input
          type="text"
          className="form-input"
          placeholder="Name of person preparing this report"
          value={preparedBy}
          onChange={(e) => setPreparedBy(e.target.value)}
        />
      </div>

      {/* ---- The A4 report ---- */}
      <div className="report-page">
        <ReportHeader data={data} preparedBy={preparedBy} />

        {toggles.summary && (
          <ReportExecutiveSummary value={summary} onChange={setSummary} />
        )}

        {toggles.kpis && (
          <ReportKpiTable kpis={data.kpis} />
        )}

        {toggles.charts && (
          <ReportCharts data={data} />
        )}

        {toggles.closedLoop && (
          <ReportClosedLoop rows={data.closedLoop} />
        )}

        {toggles.evidence && (
          <ReportEvidence photos={data.photos} />
        )}

        {toggles.recommendations && (
          <ReportRecommendations value={recommendations} onChange={setRecommendations} />
        )}

        {toggles.approvedBy && (
          <ReportApprovedBy
            name={approvedName}
            role={approvedRole}
            date={approvedDate}
            onNameChange={setApprovedName}
            onRoleChange={setApprovedRole}
            onDateChange={setApprovedDate}
          />
        )}

        <div className="report-footer">
          <span>Generated on {new Date().toLocaleString()}</span>
          <span>{data.companyName}</span>
        </div>
      </div>
    </div>
  );
}