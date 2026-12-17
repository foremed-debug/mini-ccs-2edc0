import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Building2, Users, Activity, Droplets, Wind, Shield, AlertTriangle, TrendingUp, Search, Filter, Download, Settings, ChevronRight, Home, Eye, CheckCircle2, Beaker, AlertCircle, CheckCircle, Thermometer, Bell, X, Upload, Plus, Printer, FileSpreadsheet, Save, RefreshCw, ChevronDown, FileText, Award, Target, TrendingDown, BookOpen, Zap, BarChart3, ExternalLink, FileCheck, Globe , GitBranch, PlayCircle, Clock, Gauge, Calendar, Package, Wrench, ClipboardCheck, Edit, Trash2, ShoppingCart } from 'lucide-react';
import { BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, AreaChart, Area, LineChart, Line, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar } from 'recharts';
import ControlModule from './modules/ControlModule';
import { MODULES_BY_TITLE } from './modules/registry';

// ==================== UTILITY FUNCTIONS ====================
const COLORS = {
  primary: ['#3b82f6', '#2563eb', '#1d4ed8', '#1e40af', '#1e3a8a'],
  status: { green: '#10b981', amber: '#f59e0b', red: '#ef4444', blue: '#3b82f6', purple: '#a855f7' }
};

const generateTrendData = (days, endValue, variability) => {
  const data = [];
  let value = endValue;
  for (let i = days; i >= 0; i--) {
    value += (Math.random() - 0.5) * variability;
    value = Math.max(0, Math.min(100, value));
    const date = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
    data.push({ date: date.toISOString().split('T')[0], value: Math.round(value * 10) / 10 });
  }
  return data;
};

const calculateCompositeScore = (kpis) => {
  if (!kpis || kpis.length === 0) return 0;
  const scores = kpis.map(kpi => {
    if (typeof kpi === 'number') return kpi;
    const isHigherBetter = !['deviationVisibilityLag'].includes(kpi.id);
    const normalized = isHigherBetter 
      ? Math.max(0, Math.min(100, 70 + 30 * (kpi.current / kpi.target)))
      : Math.max(0, Math.min(100, 70 + 30 * (kpi.target / Math.max(kpi.current, 0.001))));
    return normalized;
  });
  return Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
};

const calculateFoundationScore = (personnelScore, qrmScore, scienceScore) => {
  return Math.round(personnelScore * 0.35 + qrmScore * 0.35 + scienceScore * 0.30);
};

// ==================== VALIDATION INTERFACES ====================
interface PIDParameters {
  Kp: number;
  Ki: number;
  Kd: number;
  setpoint: number;
  processVariable: number;
  error: number;
  integral: number;
  derivative: number;
  output: number;
}

interface ChangeControlRecord {
  id: string;
  changeType: string;
  description: string;
  justification: string;
  riskAssessment: string;
  status: 'Draft' | 'Under Review' | 'Approved' | 'Implemented' | 'Rejected';
  priority: 'Low' | 'Medium' | 'High' | 'Critical';
  submittedBy: string;
  submittedDate: string;
  reviewedBy?: string;
  approvedBy?: string;
  implementedDate?: string;
  affectedSystems: string[];
  pidAdjustments?: PIDParameters;
}

interface CAPARecord {
  id: string;
  type: 'Corrective' | 'Preventive';
  description: string;
  rootCause: string;
  actionPlan: string;
  status: 'Open' | 'In Progress' | 'Under Review' | 'Closed';
  priority: 'Low' | 'Medium' | 'High' | 'Critical';
  assignedTo: string;
  dueDate: string;
  completedDate?: string;
  effectiveness?: 'Effective' | 'Partially Effective' | 'Not Effective' | 'Pending';
  relatedValidation?: string;
}

const calculatePIDOutput = (params: PIDParameters): number => {
  const error = params.setpoint - params.processVariable;
  const proportional = params.Kp * error;
  const integral = params.Ki * params.integral;
  const derivative = params.Kd * (error - params.error);
  const output = proportional + integral + derivative;
  return Math.max(-100, Math.min(100, output));
};

// ==================== QUALIFICATION & VALIDATION DASHBOARD INTERFACES ====================
// ==================== INTERFACES ====================
interface Equipment {
  equipment_id: string;
  equipment_type: string;
  manufacturer: string;
  model: string;
  serial_number?: string;
  department: string;
  area: string;
  cleanroom_grade?: string;
  system_owner: string;
  qualification_stages: string[];
  current_status: 'Qualified' | 'In Progress' | 'Pending' | 'Overdue' | 'Decommissioned';
  initial_qual_date: string;
  qual_report_ref: string;
  qualified_by: string;
  approved_by: string;
  risk_level: 'High' | 'Medium' | 'Low';
  risk_justification: string;
  requalification_frequency: number;
  next_requal_due: string;
  days_to_due: number;
  overdue_flag: boolean;
  performance_score?: number;
  uptime_percentage?: number;
  installation_date?: string;
  warranty_expiry?: string;
  last_maintenance_date?: string;
  next_maintenance_due?: string;
  maintenance_frequency_days?: number;
  total_maintenance_events?: number;
  spare_parts?: SparePart[];
  consumables?: Consumable[];
  accessories?: Accessory[];
  service_history?: ServiceRecord[];
  calibration_history?: CalibrationRecord[];
  operational_hours?: number;
  lifecycle_stage?: 'New' | 'Active' | 'Aging' | 'End-of-Life';
  estimated_replacement_date?: string;
}

interface Accessory {
  accessory_id: string;
  accessory_name: string;
  accessory_type: string;
  model: string;
  serial_number?: string;
  installation_date?: string;
  expiry_date?: string;
  status: 'Active' | 'Inactive' | 'Requires Replacement';
}

interface SparePart {
  part_id: string;
  part_name: string;
  part_number: string;
  quantity_available: number;
  minimum_stock: number;
  last_ordered: string;
  supplier: string;
  lead_time_days: number;
  unit_cost?: number;
  critical: boolean;
  location?: string;
}

interface Consumable {
  consumable_id: string;
  consumable_name: string;
  lot_number: string;
  expiry_date: string;
  quantity_remaining: number;
  unit: string;
  reorder_point: number;
  usage_rate_per_month: number;
  supplier: string;
  unit_cost?: number;
  location?: string;
}

interface ServiceRecord {
  service_id: string;
  service_date: string;
  service_type: 'Preventive' | 'Corrective' | 'Emergency' | 'Calibration';
  technician: string;
  duration_hours: number;
  cost: number;
  parts_replaced: string[];
  findings: string;
  actions_taken: string;
  next_service_due: string;
}

interface CalibrationRecord {
  calibration_id: string;
  calibration_date: string;
  calibration_type: string;
  reference_standard: string;
  results: string;
  pass_fail: 'Pass' | 'Fail';
  certificate_number: string;
  next_calibration_due: string;
}

interface TrendDataPoint {
  month: string;
  qualified: number;
  inProgress: number;
  overdue: number;
  performanceScore: number;
  uptimePercentage: number;
  maintenanceEvents: number;
  calibrationsDue: number;
  serviceCount: number;
  spareParts: number;
  consumablesExpiring: number;
  operationalHours: number;
}

interface NotificationItem {
  id: string;
  type: 'error' | 'warning' | 'info' | 'success';
  title: string;
  message: string;
  timestamp: Date;
  read: boolean;
  actionRequired: boolean;
}

interface MaintenanceSchedule {
  schedule_id?: string;
  equipment_id: string;
  maintenance_type: string;
  scheduled_date: string;
  frequency: string;
  assigned_to: string;
  description: string;
  status?: 'Scheduled' | 'In Progress' | 'Completed' | 'Cancelled';
}

interface OrderForm {
  order_id?: string;
  order_type: 'Spare Part' | 'Consumable';
  equipment_id?: string;
  item_id?: string;
  item_name: string;
  quantity: number;
  supplier: string;
  urgency: 'Normal' | 'Urgent' | 'Emergency';
  requested_by: string;
  request_date: string;
  expected_delivery: string;
  cost_estimate: number;
  status?: 'Draft' | 'Submitted' | 'Approved' | 'Ordered' | 'Received';
}

interface ScheduleItem {
  id: string;
  type: 'Equipment' | 'Spare Part' | 'Consumable' | 'Calibration' | 'Maintenance';
  item_name: string;
  scheduled_date: string;
  status: 'Pending' | 'Ordered' | 'Completed';
  cost?: number;
  priority: 'Low' | 'Medium' | 'High';
  notes?: string;
}

// ==================== UTILITY FUNCTIONS ====================
const formatDate = (dateString: string | undefined): string => {
  if (!dateString) return 'N/A';
  try {
    const date = new Date(dateString);
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${months[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
  } catch {
    return 'Invalid Date';
  }
};

const calculateDaysToExpiry = (expiryDate: string): number => {
  const today = new Date();
  const expiry = new Date(expiryDate);
  const diffTime = expiry.getTime() - today.getTime();
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
};

const getExpiryStatus = (days: number) => {
  if (days < 0) return { color: '#ef4444', label: 'EXPIRED', bgColor: '#fee2e2' };
  if (days <= 30) return { color: '#f59e0b', label: 'EXPIRING SOON', bgColor: '#fed7aa' };
  if (days <= 90) return { color: '#3b82f6', label: 'CHECK SOON', bgColor: '#dbeafe' };
  return { color: '#10b981', label: 'OK', bgColor: '#d1fae5' };
};

// ==================== MOCK DATA GENERATOR ====================
const generateComprehensiveMockData = () => {
  const generateAccessories = (): Accessory[] => [
    {
      accessory_id: 'ACC-001',
      accessory_name: 'Column Holder',
      accessory_type: 'Analytical Column Holder',
      model: 'CH-100',
      serial_number: 'CH-2024-001',
      installation_date: '2023-06-15',
      status: 'Active'
    },
    {
      accessory_id: 'ACC-002',
      accessory_name: 'Autosampler Tray',
      accessory_type: 'Sample Holder',
      model: 'AST-96',
      installation_date: '2023-06-15',
      status: 'Active'
    },
    {
      accessory_id: 'ACC-003',
      accessory_name: 'UV Lamp',
      accessory_type: 'Detector Component',
      model: 'UV-D2',
      serial_number: 'UV-2024-789',
      installation_date: '2024-03-10',
      expiry_date: '2025-03-10',
      status: 'Active'
    }
  ];

  const generateServiceHistory = (): ServiceRecord[] => {
    const services: ServiceRecord[] = [];
    const types: Array<'Preventive' | 'Corrective' | 'Emergency' | 'Calibration'> = 
      ['Preventive', 'Corrective', 'Emergency', 'Calibration'];
    
    for (let i = 0; i < 5; i++) {
      const serviceDate = new Date();
      serviceDate.setMonth(serviceDate.getMonth() - i * 2);
      
      services.push({
        service_id: `SRV-${String(i + 1).padStart(3, '0')}`,
        service_date: serviceDate.toISOString().split('T')[0],
        service_type: types[i % types.length],
        technician: ['John Smith', 'Mike Johnson', 'Sarah Williams', 'David Chen', 'Emma Rodriguez'][i % 5],
        duration_hours: 2 + Math.random() * 6,
        cost: 500 + Math.random() * 2000,
        parts_replaced: i % 2 === 0 ? ['Filter', 'Seal'] : [],
        findings: 'Equipment operating within specifications',
        actions_taken: 'Routine maintenance performed, all checks passed',
        next_service_due: new Date(serviceDate.setMonth(serviceDate.getMonth() + 3)).toISOString().split('T')[0]
      });
    }
    
    return services;
  };

  const generateSpareParts = (): SparePart[] => [
    {
      part_id: 'SP-001',
      part_name: 'HEPA Filter',
      part_number: 'HF-2000-A',
      quantity_available: 5,
      minimum_stock: 2,
      last_ordered: '2024-08-15',
      supplier: 'FilterTech Inc.',
      lead_time_days: 14,
      unit_cost: 450,
      critical: true,
      location: 'Warehouse-A-Shelf-3'
    },
    {
      part_id: 'SP-002',
      part_name: 'Pump Seal Kit',
      part_number: 'PSK-100',
      quantity_available: 3,
      minimum_stock: 1,
      last_ordered: '2024-09-20',
      supplier: 'Industrial Supplies Co.',
      lead_time_days: 7,
      unit_cost: 125,
      critical: true,
      location: 'Warehouse-A-Shelf-5'
    },
    {
      part_id: 'SP-003',
      part_name: 'UV Detector Lamp',
      part_number: 'UV-D2-LAMP',
      quantity_available: 2,
      minimum_stock: 1,
      last_ordered: '2024-07-10',
      supplier: 'Lab Supplies Direct',
      lead_time_days: 21,
      unit_cost: 285,
      critical: false,
      location: 'Warehouse-B-Shelf-1'
    }
  ];

  const generateConsumables = (): Consumable[] => {
    const today = new Date();
    return [
      {
        consumable_id: 'CON-001',
        consumable_name: 'HPLC Calibration Standard',
        lot_number: 'CAL-2024-789',
        expiry_date: new Date(today.getFullYear(), today.getMonth() + 3, 15).toISOString().split('T')[0],
        quantity_remaining: 150,
        unit: 'mL',
        reorder_point: 50,
        usage_rate_per_month: 30,
        supplier: 'ChemSupply Inc.',
        unit_cost: 2.50,
        location: 'Fridge-Lab-A'
      },
      {
        consumable_id: 'CON-002',
        consumable_name: 'Mobile Phase Buffer',
        lot_number: 'MPB-2024-456',
        expiry_date: new Date(today.getFullYear(), today.getMonth() + 6, 1).toISOString().split('T')[0],
        quantity_remaining: 2500,
        unit: 'mL',
        reorder_point: 500,
        usage_rate_per_month: 400,
        supplier: 'Lab Reagents Co.',
        unit_cost: 0.75,
        location: 'Storage-Room-C'
      },
      {
        consumable_id: 'CON-003',
        consumable_name: 'Syringe Filters (0.45µm)',
        lot_number: 'SF-2024-123',
        expiry_date: new Date(today.getFullYear() + 1, today.getMonth(), 15).toISOString().split('T')[0],
        quantity_remaining: 85,
        unit: 'units',
        reorder_point: 25,
        usage_rate_per_month: 15,
        supplier: 'FilterTech Inc.',
        unit_cost: 1.20,
        location: 'Cabinet-Lab-B'
      },
      {
        consumable_id: 'CON-004',
        consumable_name: 'Cleaning Solution',
        lot_number: 'CS-2024-987',
        expiry_date: new Date(today.getFullYear(), today.getMonth() + 1, 20).toISOString().split('T')[0],
        quantity_remaining: 45,
        unit: 'L',
        reorder_point: 20,
        usage_rate_per_month: 10,
        supplier: 'Maintenance Supplies Ltd.',
        unit_cost: 0.45,
        location: 'Storage-Room-A'
      }
    ];
  };

  const generateCalibrationHistory = (): CalibrationRecord[] => [
    {
      calibration_id: 'CAL-001',
      calibration_date: '2024-09-15',
      calibration_type: 'Routine Calibration',
      reference_standard: 'NIST-STD-12345',
      results: 'All parameters within ±2% tolerance',
      pass_fail: 'Pass',
      certificate_number: 'CERT-2024-0915-001',
      next_calibration_due: '2025-03-15'
    },
    {
      calibration_id: 'CAL-002',
      calibration_date: '2024-06-10',
      calibration_type: 'Performance Verification',
      reference_standard: 'NIST-STD-12346',
      results: 'System suitability test passed',
      pass_fail: 'Pass',
      certificate_number: 'CERT-2024-0610-002',
      next_calibration_due: '2024-12-10'
    },
    {
      calibration_id: 'CAL-003',
      calibration_date: '2024-03-05',
      calibration_type: 'Multi-Point Calibration',
      reference_standard: 'NIST-STD-12347',
      results: 'R² = 0.9998, all points within spec',
      pass_fail: 'Pass',
      certificate_number: 'CERT-2024-0305-003',
      next_calibration_due: '2024-09-05'
    }
  ];

  const equipment: Equipment[] = [
    {
      equipment_id: 'QC-HPLC-001',
      equipment_type: 'HPLC System',
      manufacturer: 'Agilent',
      model: '1260 Infinity II',
      serial_number: 'AG1260II-2023-001',
      department: 'QC',
      area: 'QC Lab (Main)',
      cleanroom_grade: 'D',
      system_owner: 'QC Manager',
      qualification_stages: ['DQ', 'IQ', 'OQ', 'PQ'],
      current_status: 'Qualified',
      initial_qual_date: '2023-06-15',
      qual_report_ref: 'QR-QC-HPLC-001-2023',
      qualified_by: 'John Smith',
      approved_by: 'Mary Johnson',
      risk_level: 'High',
      risk_justification: 'Critical for release testing',
      requalification_frequency: 12,
      next_requal_due: '2025-06-15',
      days_to_due: 234,
      overdue_flag: false,
      performance_score: 98,
      uptime_percentage: 99,
      installation_date: '2023-05-01',
      warranty_expiry: '2026-05-01',
      last_maintenance_date: '2024-09-15',
      next_maintenance_due: '2024-12-15',
      maintenance_frequency_days: 90,
      total_maintenance_events: 12,
      spare_parts: generateSpareParts(),
      consumables: generateConsumables(),
      accessories: generateAccessories(),
      service_history: generateServiceHistory(),
      calibration_history: generateCalibrationHistory(),
      operational_hours: 8500,
      lifecycle_stage: 'Active',
      estimated_replacement_date: '2033-05-01'
    },
    {
      equipment_id: 'MFG-MIX-002',
      equipment_type: 'Mixer',
      manufacturer: 'GEA',
      model: 'PMA 600',
      serial_number: 'GEA-PMA-2020-045',
      department: 'Manufacturing',
      area: 'Production Floor 2',
      cleanroom_grade: 'C',
      system_owner: 'Production Manager',
      qualification_stages: ['DQ', 'IQ', 'OQ', 'PQ'],
      current_status: 'Overdue',
      initial_qual_date: '2020-11-20',
      qual_report_ref: 'QR-MFG-MIX-002-2020',
      qualified_by: 'Sarah Williams',
      approved_by: 'David Chen',
      risk_level: 'Medium',
      risk_justification: 'Used in non-sterile manufacturing',
      requalification_frequency: 24,
      next_requal_due: '2024-09-20',
      days_to_due: -34,
      overdue_flag: true,
      performance_score: 85,
      uptime_percentage: 92,
      installation_date: '2020-10-01',
      warranty_expiry: '2023-10-01',
      last_maintenance_date: '2024-07-10',
      next_maintenance_due: '2024-10-10',
      maintenance_frequency_days: 90,
      total_maintenance_events: 32,
      spare_parts: generateSpareParts(),
      consumables: generateConsumables(),
      accessories: generateAccessories(),
      service_history: generateServiceHistory(),
      calibration_history: generateCalibrationHistory(),
      operational_hours: 18500,
      lifecycle_stage: 'Aging',
      estimated_replacement_date: '2028-10-01'
    },
    {
      equipment_id: 'UTIL-WFI-003',
      equipment_type: 'WFI System',
      manufacturer: 'MECO',
      model: 'MASTERpure',
      serial_number: 'MECO-WFI-2021-003',
      department: 'Utilities',
      area: 'Utility Room',
      system_owner: 'Engineering Manager',
      qualification_stages: ['DQ', 'IQ', 'OQ', 'PQ'],
      current_status: 'Qualified',
      initial_qual_date: '2021-08-10',
      qual_report_ref: 'QR-UTIL-WFI-003-2021',
      qualified_by: 'Mike Johnson',
      approved_by: 'Patricia Wong',
      risk_level: 'High',
      risk_justification: 'Critical utility for manufacturing',
      requalification_frequency: 12,
      next_requal_due: '2025-08-10',
      days_to_due: 290,
      overdue_flag: false,
      performance_score: 97,
      uptime_percentage: 98,
      installation_date: '2021-06-01',
      warranty_expiry: '2024-06-01',
      last_maintenance_date: '2024-09-20',
      next_maintenance_due: '2024-10-20',
      maintenance_frequency_days: 30,
      total_maintenance_events: 42,
      spare_parts: generateSpareParts(),
      consumables: generateConsumables(),
      accessories: generateAccessories(),
      service_history: generateServiceHistory(),
      calibration_history: generateCalibrationHistory(),
      operational_hours: 28000,
      lifecycle_stage: 'Active',
      estimated_replacement_date: '2031-06-01'
    },
    {
      equipment_id: 'QC-GC-004',
      equipment_type: 'Gas Chromatograph',
      manufacturer: 'Shimadzu',
      model: 'GC-2030',
      serial_number: 'SHZ-GC-2024-007',
      department: 'QC',
      area: 'QC Lab (Residuals)',
      cleanroom_grade: 'D',
      system_owner: 'QC Manager',
      qualification_stages: ['DQ', 'IQ', 'OQ'],
      current_status: 'In Progress',
      initial_qual_date: '2024-08-01',
      qual_report_ref: 'QR-QC-GC-004-2024',
      qualified_by: 'Emma Rodriguez',
      approved_by: 'Steven Kim',
      risk_level: 'Medium',
      risk_justification: 'Used for residual solvent testing',
      requalification_frequency: 18,
      next_requal_due: '2026-02-01',
      days_to_due: 465,
      overdue_flag: false,
      performance_score: 95,
      uptime_percentage: 96,
      installation_date: '2024-07-01',
      warranty_expiry: '2027-07-01',
      last_maintenance_date: '2024-09-01',
      next_maintenance_due: '2024-12-01',
      maintenance_frequency_days: 90,
      total_maintenance_events: 3,
      spare_parts: generateSpareParts(),
      consumables: generateConsumables(),
      accessories: generateAccessories(),
      service_history: generateServiceHistory(),
      calibration_history: generateCalibrationHistory(),
      operational_hours: 850,
      lifecycle_stage: 'New',
      estimated_replacement_date: '2034-07-01'
    },
    {
      equipment_id: 'PROD-FBD-005',
      equipment_type: 'Fluid Bed Dryer',
      manufacturer: 'Glatt',
      model: 'WSG 30',
      serial_number: 'GLT-FBD-2022-012',
      department: 'Manufacturing',
      area: 'Production Floor 3',
      cleanroom_grade: 'C',
      system_owner: 'Production Manager',
      qualification_stages: ['DQ', 'IQ', 'OQ', 'PQ'],
      current_status: 'Qualified',
      initial_qual_date: '2022-10-01',
      qual_report_ref: 'QR-PROD-FBD-005-2022',
      qualified_by: 'Robert Lee',
      approved_by: 'Jennifer Davis',
      risk_level: 'High',
      risk_justification: 'Critical drying process equipment',
      requalification_frequency: 18,
      next_requal_due: '2025-04-01',
      days_to_due: 159,
      overdue_flag: false,
      performance_score: 94,
      uptime_percentage: 97,
      installation_date: '2022-08-01',
      warranty_expiry: '2025-08-01',
      last_maintenance_date: '2024-08-15',
      next_maintenance_due: '2024-11-15',
      maintenance_frequency_days: 90,
      total_maintenance_events: 22,
      spare_parts: generateSpareParts(),
      consumables: generateConsumables(),
      accessories: generateAccessories(),
      service_history: generateServiceHistory(),
      calibration_history: generateCalibrationHistory(),
      operational_hours: 12000,
      lifecycle_stage: 'Active',
      estimated_replacement_date: '2032-08-01'
    },
    {
      equipment_id: 'LAB-ICP-006',
      equipment_type: 'ICP-MS',
      manufacturer: 'PerkinElmer',
      model: 'NexION 2000',
      serial_number: 'PE-ICP-2023-089',
      department: 'QC',
      area: 'QC Lab (Metals)',
      cleanroom_grade: 'D',
      system_owner: 'QC Manager',
      qualification_stages: ['DQ', 'IQ', 'OQ', 'PQ'],
      current_status: 'Qualified',
      initial_qual_date: '2023-09-05',
      qual_report_ref: 'QR-LAB-ICP-006-2023',
      qualified_by: 'Patricia Wong',
      approved_by: 'Steven Kim',
      risk_level: 'Medium',
      risk_justification: 'Used for elemental impurities testing',
      requalification_frequency: 18,
      next_requal_due: '2025-03-05',
      days_to_due: 132,
      overdue_flag: false,
      performance_score: 96,
      uptime_percentage: 98,
      installation_date: '2023-08-01',
      warranty_expiry: '2026-08-01',
      last_maintenance_date: '2024-09-10',
      next_maintenance_due: '2024-12-10',
      maintenance_frequency_days: 90,
      total_maintenance_events: 10,
      spare_parts: generateSpareParts(),
      consumables: generateConsumables(),
      accessories: generateAccessories(),
      service_history: generateServiceHistory(),
      calibration_history: generateCalibrationHistory(),
      operational_hours: 4200,
      lifecycle_stage: 'Active',
      estimated_replacement_date: '2033-08-01'
    }
  ];

  // Generate 12-month trend data with realistic values
  const trendData: TrendDataPoint[] = [];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const currentMonth = new Date().getMonth();
  
  for (let i = 0; i < 12; i++) {
    const monthIndex = (currentMonth - 11 + i + 12) % 12;
    const seasonFactor = Math.sin((monthIndex / 12) * Math.PI * 2) * 5 + 85;
    
    trendData.push({
      month: months[monthIndex],
      qualified: Math.floor(seasonFactor + Math.random() * 10),
      inProgress: 3 + Math.floor(Math.random() * 7),
      overdue: Math.floor(Math.random() * 4),
      performanceScore: 85 + Math.random() * 15,
      uptimePercentage: 92 + Math.random() * 7,
      maintenanceEvents: 3 + Math.floor(Math.random() * 6),
      calibrationsDue: 1 + Math.floor(Math.random() * 5),
      serviceCount: 4 + Math.floor(Math.random() * 4),
      spareParts: 6 + Math.floor(Math.random() * 8),
      consumablesExpiring: Math.floor(Math.random() * 7),
      operationalHours: 650 + Math.floor(Math.random() * 150)
    });
  }

  return { equipment, trendData };
};

// Generate schedule data
const generateScheduleData = (): ScheduleItem[] => {
  const today = new Date();
  const schedules: ScheduleItem[] = [];
  
  // Equipment purchases
  for (let i = 1; i <= 3; i++) {
    const date = new Date(today);
    date.setMonth(date.getMonth() + i * 3);
    schedules.push({
      id: `EQ-${i}`,
      type: 'Equipment',
      item_name: `Equipment Purchase ${i}`,
      scheduled_date: date.toISOString().split('T')[0],
      status: i === 1 ? 'Ordered' : 'Pending',
      cost: 50000 + Math.random() * 100000,
      priority: i === 1 ? 'High' : 'Medium',
      notes: `Planned equipment acquisition Q${Math.ceil((today.getMonth() + i * 3) / 3)}`
    });
  }
  
  // Spare parts
  for (let i = 1; i <= 6; i++) {
    const date = new Date(today);
    date.setMonth(date.getMonth() + i * 2);
    schedules.push({
      id: `SP-${i}`,
      type: 'Spare Part',
      item_name: `Spare Parts Order ${i}`,
      scheduled_date: date.toISOString().split('T')[0],
      status: i <= 2 ? 'Completed' : 'Pending',
      cost: 1000 + Math.random() * 5000,
      priority: i % 3 === 0 ? 'High' : 'Medium',
      notes: `Bimonthly spare parts replenishment`
    });
  }
  
  // Consumables
  for (let i = 1; i <= 12; i++) {
    const date = new Date(today);
    date.setMonth(date.getMonth() + i);
    schedules.push({
      id: `CON-${i}`,
      type: 'Consumable',
      item_name: `Consumables Restock ${i}`,
      scheduled_date: date.toISOString().split('T')[0],
      status: i <= 1 ? 'Completed' : 'Pending',
      cost: 500 + Math.random() * 2000,
      priority: 'Medium',
      notes: `Monthly consumables procurement`
    });
  }
  
  // Calibrations
  for (let i = 1; i <= 4; i++) {
    const date = new Date(today);
    date.setMonth(date.getMonth() + i * 3);
    schedules.push({
      id: `CAL-${i}`,
      type: 'Calibration',
      item_name: `Calibration Cycle ${i}`,
      scheduled_date: date.toISOString().split('T')[0],
      status: 'Pending',
      priority: 'High',
      notes: `Quarterly calibration campaign`
    });
  }
  
  // Maintenance
  for (let i = 1; i <= 4; i++) {
    const date = new Date(today);
    date.setMonth(date.getMonth() + i * 3);
    schedules.push({
      id: `MAINT-${i}`,
      type: 'Maintenance',
      item_name: `Preventive Maintenance Cycle ${i}`,
      scheduled_date: date.toISOString().split('T')[0],
      status: 'Pending',
      priority: i === 1 ? 'High' : 'Medium',
      notes: `Quarterly maintenance shutdown`
    });
  }
  
  return schedules.sort((a, b) => new Date(a.scheduled_date).getTime() - new Date(b.scheduled_date).getTime());
};

// ==================== COMPONENTS ====================
const ConfirmationDialog: React.FC<{
  isOpen: boolean;
  title: string;
  message: string;
  onConfirm: () => void;
  onCancel: () => void;
  confirmText?: string;
  confirmColor?: string;
}> = ({ isOpen, title, message, onConfirm, onCancel, confirmText = 'Confirm', confirmColor = '#ef4444' }) => {
  if (!isOpen) return null;

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(0,0,0,0.5)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 2000
    }}>
      <div style={{
        backgroundColor: 'white',
        borderRadius: '12px',
        padding: '24px',
        maxWidth: '400px',
        width: '90%',
        boxShadow: '0 10px 25px rgba(0,0,0,0.2)'
      }}>
        <h3 style={{ fontSize: '18px', fontWeight: 600, marginBottom: '12px' }}>{title}</h3>
        <p style={{ fontSize: '14px', color: '#6b7280', marginBottom: '24px' }}>{message}</p>
        <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
          <button
            onClick={onCancel}
            style={{
              padding: '8px 16px',
              backgroundColor: '#f3f4f6',
              color: '#374151',
              border: 'none',
              borderRadius: '6px',
              cursor: 'pointer',
              fontSize: '14px',
              fontWeight: 500
            }}
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            style={{
              padding: '8px 16px',
              backgroundColor: confirmColor,
              color: 'white',
              border: 'none',
              borderRadius: '6px',
              cursor: 'pointer',
              fontSize: '14px',
              fontWeight: 500
            }}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
};

// ==================== MAIN DASHBOARD COMPONENT ====================




// ==================== ALERT COMPONENT ====================
const Alert = ({ type, message, onClose }) => {
  useEffect(() => {
    const timer = setTimeout(onClose, 5000);
    return () => clearTimeout(timer);
  }, [onClose]);

  const bgColor = type === 'success' ? 'bg-green-50 border-green-500 text-green-800' :
                  type === 'warning' ? 'bg-amber-50 border-amber-500 text-amber-800' :
                  'bg-red-50 border-red-500 text-red-800';

  return (
    <div className={`border-l-4 p-4 mb-4 ${bgColor} flex items-center justify-between rounded`}>
      <div className="flex items-center gap-2">
        <span className="text-xl">{type === 'success' ? '✓' : type === 'warning' ? '⚠' : '✗'}</span>
        <span>{message}</span>
      </div>
      <button onClick={onClose} className="text-xl hover:opacity-70">&times;</button>
    </div>
  );
};

// ==================== KPI CARD ====================
const KPICard = ({ kpi }) => {
  const getColor = () => {
    const isHigherBetter = !['deviationVisibilityLag'].includes(kpi.id);
    if (isHigherBetter) {
      if (kpi.current >= kpi.target) return 'bg-green-500';
      if (kpi.current >= kpi.target * 0.9) return 'bg-amber-500';
      return 'bg-red-500';
    } else {
      if (kpi.current <= kpi.target) return 'bg-green-500';
      return 'bg-amber-500';
    }
  };

  return (
    <div className="bg-white rounded-lg shadow p-4 hover:shadow-lg transition">
      <div className="flex justify-between items-start mb-3">
        <div className="flex-1">
          <h4 className="text-xs font-medium text-gray-600 mb-1">{kpi.name}</h4>
          <div className="text-2xl font-bold text-gray-900">{kpi.current}{kpi.unit}</div>
          <span className="text-xs text-gray-500">Target: {kpi.target}{kpi.unit}</span>
        </div>
        <div className={`w-3 h-3 rounded-full ${getColor()}`} />
      </div>
      <ResponsiveContainer width="100%" height={50}>
        <AreaChart data={kpi.trend}>
          <Area type="monotone" dataKey="value" stroke="#3b82f6" fill="#93c5fd" />
        </AreaChart>
      </ResponsiveContainer>
      <div className="mt-3 flex justify-between text-xs text-gray-500">
        <span>{kpi.frequency}</span>
        <span>{kpi.owner}</span>
      </div>
    </div>
  );
};

// ==================== HVAC DASHBOARD COMPONENT ====================
const HVACDashboard = () => {
  const [data, setData] = useState([]);
  const [selectedSite, setSelectedSite] = useState('All Sites');
  const [selectedBuilding, setSelectedBuilding] = useState('All Buildings');
  const [selectedRoom, setSelectedRoom] = useState('All Rooms');
  const [selectedGrade, setSelectedGrade] = useState('All Grades');
  const [selectedStatus, setSelectedStatus] = useState('All Statuses');
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [lastUpdate, setLastUpdate] = useState(new Date());
  const [showFilters, setShowFilters] = useState(true);
  const [showImportModal, setShowImportModal] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [showManualModal, setShowManualModal] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const fileRef = useRef(null);

  const [entry, setEntry] = useState({
    site: 'ARE-SHJ-WH',
    building: 'B1',
    room: 'Aseptic_Core',
    grade: 'A',
    dp: '',
    temp: '',
    rh: ''
  });

  useEffect(() => {
    const mockData = [];
    const sites = ['ARE-SHJ-WH', 'ARE-DXB-Plant', 'OMN-MCT-Plant', 'SAU-RYD-Facility'];
    const buildings = ['B1', 'B2', 'B3'];
    const rooms = [
      'Aseptic_Core', 'Critical_Zone_A', 'Filling_Line_1', 'Filling_Line_2',
      'Background_Zone', 'Transfer_Room', 'Gowning_Room_B', 'Material_Airlock',
      'Weighing_Room', 'Compounding_Room', 'Prep_Room', 'Staging_Area',
      'Warehouse_Corridor', 'Material_Storage', 'QC_Lab', 'Packaging_Area'
    ];
    const grades = ['A', 'B', 'C', 'D'];
    
    for (let i = 0; i < 300; i++) {
      const dp = 10 + Math.random() * 20;
      const temp = 18 + Math.random() * 5;
      const rh = 40 + Math.random() * 25;
      const ach = 50 + Math.random() * 30;
      const alerts = Math.random() > 0.7;
      
      mockData.push({
        id: i + 1,
        timestamp: new Date(Date.now() - Math.random() * 86400000).toISOString(),
        site: sites[Math.floor(Math.random() * sites.length)],
        building: buildings[Math.floor(Math.random() * buildings.length)],
        room: rooms[Math.floor(Math.random() * rooms.length)],
        grade: grades[Math.floor(Math.random() * grades.length)],
        dpActual: dp,
        tempActual: temp,
        rhActual: rh,
        achActual: ach,
        velocityActual: 0.3 + Math.random() * 0.3,
        doorEvents: Math.floor(Math.random() * 5),
        status: alerts ? (Math.random() > 0.5 ? 'ALERT' : 'CRITICAL_ALERT') : 'NORMAL',
        dpAlert: Math.random() > 0.8,
        tempAlert: Math.random() > 0.85,
        rhAlert: Math.random() > 0.75,
        achAlert: Math.random() > 0.8
      });
    }
    setData(mockData);
  }, []);

  useEffect(() => {
    if (autoRefresh) {
      const interval = setInterval(() => setLastUpdate(new Date()), 30000);
      return () => clearInterval(interval);
    }
  }, [autoRefresh]);

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target.result;
      const lines = text.split('\n');
      const newRecords = [];
      for (let i = 1; i < Math.min(lines.length, 50); i++) {
        if (lines[i].trim()) {
          const values = lines[i].split(',');
          newRecords.push({
            id: data.length + i,
            timestamp: new Date().toISOString(),
            site: values[0] || 'ARE-SHJ-WH',
            building: values[1] || 'B1',
            room: values[2] || 'Aseptic_Core',
            grade: values[3] || 'A',
            dpActual: parseFloat(values[4]) || 15,
            tempActual: parseFloat(values[5]) || 20,
            rhActual: parseFloat(values[6]) || 50,
            achActual: 60,
            velocityActual: 0.4,
            status: 'NORMAL'
          });
        }
      }
      setData([...newRecords, ...data]);
      setShowImportModal(false);
      setNotifications([{id: Date.now(), msg: `Imported ${newRecords.length} records`}, ...notifications].slice(0, 5));
    };
    reader.readAsText(file);
  };

  const handleManualSubmit = () => {
    const newRecord = {
      id: data.length + 1,
      timestamp: new Date().toISOString(),
      site: entry.site,
      building: entry.building,
      room: entry.room,
      grade: entry.grade,
      dpActual: parseFloat(entry.dp) || 15,
      tempActual: parseFloat(entry.temp) || 20,
      rhActual: parseFloat(entry.rh) || 50,
      achActual: 60,
      velocityActual: 0.4,
      status: 'NORMAL'
    };
    setData([newRecord, ...data]);
    setShowManualModal(false);
    setNotifications([{id: Date.now(), msg: 'Entry added'}, ...notifications].slice(0, 5));
  };

  const filteredData = useMemo(() => {
    return data.filter(item => {
      if (selectedSite !== 'All Sites' && item.site !== selectedSite) return false;
      if (selectedBuilding !== 'All Buildings' && item.building !== selectedBuilding) return false;
      if (selectedRoom !== 'All Rooms' && item.room !== selectedRoom) return false;
      if (selectedGrade !== 'All Grades' && item.grade !== selectedGrade) return false;
      if (selectedStatus !== 'All Statuses' && item.status !== selectedStatus) return false;
      return true;
    });
  }, [data, selectedSite, selectedBuilding, selectedRoom, selectedGrade, selectedStatus]);

  const stats = useMemo(() => {
    const total = filteredData.length;
    if (total === 0) return {total: 0, critical: 0, alert: 0, normal: 0, avgTemp: 0, avgRH: 0, avgDP: 0, avgACH: 0, criticalRate: 0, alertRate: 0, normalRate: 0};
    const critical = filteredData.filter(d => d.status === 'CRITICAL_ALERT').length;
    const alert = filteredData.filter(d => d.status === 'ALERT').length;
    const normal = filteredData.filter(d => d.status === 'NORMAL').length;
    return {
      total, critical, alert, normal,
      avgTemp: filteredData.reduce((s, d) => s + d.tempActual, 0) / total,
      avgRH: filteredData.reduce((s, d) => s + d.rhActual, 0) / total,
      avgDP: filteredData.reduce((s, d) => s + d.dpActual, 0) / total,
      avgACH: filteredData.reduce((s, d) => s + d.achActual, 0) / total,
      criticalRate: (critical / total) * 100,
      alertRate: (alert / total) * 100,
      normalRate: (normal / total) * 100
    };
  }, [filteredData]);

  const generateReport = () => {
    const csv = [
      ['HVAC Report', new Date().toLocaleString()],
      ['Total', stats.total],
      ['Normal', stats.normal],
      ['Alert', stats.alert],
      ['Critical', stats.critical],
      [''],
      ['Time', 'Site', 'Building', 'Room', 'Grade', 'Temp', 'RH', 'DP'],
      ...filteredData.slice(0, 100).map(d => [
        new Date(d.timestamp).toLocaleString(),
        d.site,
        d.building,
        d.room,
        d.grade,
        d.tempActual.toFixed(1),
        d.rhActual.toFixed(1),
        d.dpActual.toFixed(1)
      ])
    ].map(r => r.join(',')).join('\n');
    
    const blob = new Blob([csv], {type: 'text/csv'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'HVAC_Report.csv';
    a.click();
    setShowReportModal(false);
    setNotifications([{id: Date.now(), msg: 'Report generated'}, ...notifications].slice(0, 5));
  };

  const sites = ['All Sites', ...new Set(data.map(d => d.site))];
  const buildings = ['All Buildings', ...new Set(data.map(d => d.building))];
  const rooms = ['All Rooms', ...new Set(data.map(d => d.room))];
  const grades = ['All Grades', ...new Set(data.map(d => d.grade))];
  const statuses = ['All Statuses', 'NORMAL', 'ALERT', 'CRITICAL_ALERT'];

  const statusDist = [
    {name: 'Normal', value: stats.normal, color: '#10b981'},
    {name: 'Alert', value: stats.alert, color: '#f59e0b'},
    {name: 'Critical', value: stats.critical, color: '#ef4444'}
  ];

  const trends = filteredData.slice(0, 50).reverse().map(d => ({
    time: new Date(d.timestamp).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'}),
    temperature: d.tempActual,
    humidity: d.rhActual,
    pressure: d.dpActual
  }));

  const gradeBreak = ['A', 'B', 'C', 'D'].map(g => {
    const gdata = filteredData.filter(d => d.grade === g);
    return {
      grade: `Grade ${g}`,
      total: gdata.length,
      critical: gdata.filter(d => d.status === 'CRITICAL_ALERT').length,
      alert: gdata.filter(d => d.status === 'ALERT').length,
      normal: gdata.filter(d => d.status === 'NORMAL').length
    };
  }).filter(g => g.total > 0);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-slate-900 text-white">
      <header className="bg-slate-900/80 backdrop-blur-lg border-b border-slate-700 sticky top-0 z-50">
        <div className="container mx-auto px-4 py-3">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-3">
              <Activity className="w-6 h-6" />
              <div>
                <h1 className="text-lg font-bold">HVAC Monitoring System</h1>
                <p className="text-xs text-slate-400">{lastUpdate.toLocaleTimeString()}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button className="relative p-2 hover:bg-slate-800 rounded-lg">
                <Bell className="w-5 h-5" />
                {notifications.length > 0 && (
                  <span className="absolute -top-1 -right-1 bg-red-500 text-xs rounded-full w-5 h-5 flex items-center justify-center">
                    {notifications.length}
                  </span>
                )}
              </button>
              <button onClick={() => setShowManualModal(true)} className="px-3 py-2 bg-purple-600 hover:bg-purple-700 rounded-lg flex items-center gap-2 text-sm">
                <Plus className="w-4 h-4" />Entry
              </button>
              <button onClick={() => setShowImportModal(true)} className="px-3 py-2 bg-green-600 hover:bg-green-700 rounded-lg flex items-center gap-2 text-sm">
                <Upload className="w-4 h-4" />Import
              </button>
              <button onClick={() => setShowReportModal(true)} className="px-3 py-2 bg-orange-600 hover:bg-orange-700 rounded-lg flex items-center gap-2 text-sm">
                <Printer className="w-4 h-4" />Report
              </button>
              <button onClick={() => setAutoRefresh(!autoRefresh)} className={`p-2 rounded-lg ${autoRefresh ? 'bg-green-600' : 'bg-slate-700'}`}>
                <RefreshCw className={`w-4 h-4 ${autoRefresh ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>
        </div>
      </header>

      {showImportModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-slate-800 rounded-xl border border-slate-700 max-w-lg w-full">
            <div className="p-4 border-b border-slate-700 flex justify-between">
              <h2 className="text-xl font-bold">Import Data</h2>
              <button onClick={() => setShowImportModal(false)}><X className="w-5 h-5" /></button>
            </div>
            <div className="p-4">
              <div className="border-2 border-dashed border-slate-600 rounded p-8 text-center cursor-pointer hover:border-blue-500" onClick={() => fileRef.current?.click()}>
                <FileSpreadsheet className="w-12 h-12 mx-auto text-slate-400 mb-2" />
                <p className="font-semibold">Upload CSV</p>
                <input ref={fileRef} type="file" accept=".csv" onChange={handleFileUpload} className="hidden" />
              </div>
            </div>
          </div>
        </div>
      )}

      {showReportModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-slate-800 rounded-xl border border-slate-700 max-w-md w-full">
            <div className="p-4 border-b border-slate-700 flex justify-between">
              <h2 className="text-xl font-bold">Generate Report</h2>
              <button onClick={() => setShowReportModal(false)}><X className="w-5 h-5" /></button>
            </div>
            <div className="p-4">
              <div className="bg-slate-700/50 rounded p-3 text-sm mb-4">
                <div className="flex justify-between"><span>Total:</span><span className="font-bold">{stats.total}</span></div>
                <div className="flex justify-between"><span>Normal:</span><span className="text-green-400">{stats.normal}</span></div>
                <div className="flex justify-between"><span>Critical:</span><span className="text-red-400">{stats.critical}</span></div>
              </div>
              <button onClick={generateReport} className="w-full p-4 bg-green-600 hover:bg-green-700 rounded-lg flex items-center justify-center gap-2">
                <FileSpreadsheet className="w-6 h-6" /><span>Download CSV Report</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {showManualModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-slate-800 rounded-xl border border-slate-700 max-w-xl w-full">
            <div className="p-4 border-b border-slate-700 flex justify-between">
              <h2 className="text-xl font-bold">Manual Entry</h2>
              <button onClick={() => setShowManualModal(false)}><X className="w-5 h-5" /></button>
            </div>
            <div className="p-4 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm mb-1">Site</label>
                  <select value={entry.site} onChange={(e) => setEntry({...entry, site: e.target.value})} className="w-full bg-slate-700 rounded px-3 py-2 text-sm">
                    <option>ARE-SHJ-WH</option>
                    <option>ARE-DXB-Plant</option>
                    <option>OMN-MCT-Plant</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm mb-1">Building</label>
                  <select value={entry.building} onChange={(e) => setEntry({...entry, building: e.target.value})} className="w-full bg-slate-700 rounded px-3 py-2 text-sm">
                    <option>B1</option>
                    <option>B2</option>
                    <option>B3</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm mb-1">Room</label>
                  <select value={entry.room} onChange={(e) => setEntry({...entry, room: e.target.value})} className="w-full bg-slate-700 rounded px-3 py-2 text-sm">
                    <option value="Aseptic_Core">Aseptic Core</option>
                    <option value="Critical_Zone_A">Critical Zone A</option>
                    <option value="Filling_Line_1">Filling Line 1</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm mb-1">Grade</label>
                  <select value={entry.grade} onChange={(e) => setEntry({...entry, grade: e.target.value})} className="w-full bg-slate-700 rounded px-3 py-2 text-sm">
                    <option>A</option>
                    <option>B</option>
                    <option>C</option>
                    <option>D</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm mb-1">DP (Pa)</label>
                  <input type="number" step="0.1" value={entry.dp} onChange={(e) => setEntry({...entry, dp: e.target.value})} className="w-full bg-slate-700 rounded px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-sm mb-1">Temp (°C)</label>
                  <input type="number" step="0.1" value={entry.temp} onChange={(e) => setEntry({...entry, temp: e.target.value})} className="w-full bg-slate-700 rounded px-3 py-2 text-sm" />
                </div>
                <div className="col-span-2">
                  <label className="block text-sm mb-1">RH (%)</label>
                  <input type="number" step="0.1" value={entry.rh} onChange={(e) => setEntry({...entry, rh: e.target.value})} className="w-full bg-slate-700 rounded px-3 py-2 text-sm" />
                </div>
              </div>
              <div className="flex gap-3">
                <button onClick={() => setShowManualModal(false)} className="flex-1 px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded text-sm">Cancel</button>
                <button onClick={handleManualSubmit} className="flex-1 px-4 py-2 bg-purple-600 hover:bg-purple-700 rounded flex items-center justify-center gap-2 text-sm">
                  <Save className="w-4 h-4" />Save
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="container mx-auto px-4 py-4 space-y-4">
        <div className="bg-slate-800/50 rounded-xl border border-slate-700">
          <button onClick={() => setShowFilters(!showFilters)} className="w-full flex items-center justify-between p-3">
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-blue-400" />
              <span className="font-semibold text-sm">Filters</span>
            </div>
            <ChevronDown className={`w-4 h-4 transition-transform ${showFilters ? 'rotate-180' : ''}`} />
          </button>
          {showFilters && (
            <div className="p-3 border-t border-slate-700">
              <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Site Location</label>
                  <select value={selectedSite} onChange={(e) => setSelectedSite(e.target.value)} className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
                    {sites.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Building</label>
                  <select value={selectedBuilding} onChange={(e) => setSelectedBuilding(e.target.value)} className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
                    {buildings.map(b => <option key={b} value={b}>{b}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Room / Zone</label>
                  <select value={selectedRoom} onChange={(e) => setSelectedRoom(e.target.value)} className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
                    {rooms.map(r => <option key={r} value={r}>{r.replace(/_/g, ' ')}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Cleanroom Grade</label>
                  <select value={selectedGrade} onChange={(e) => setSelectedGrade(e.target.value)} className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
                    {grades.map(g => <option key={g} value={g}>{g === 'All Grades' ? g : `Grade ${g}`}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Alert Status</label>
                  <select value={selectedStatus} onChange={(e) => setSelectedStatus(e.target.value)} className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
                    {statuses.map(s => <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>)}
                  </select>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-gradient-to-br from-emerald-600 to-emerald-700 rounded-xl p-6">
            <div className="flex justify-between mb-2">
              <CheckCircle className="w-7 h-7" />
              <div className="text-3xl font-bold">{stats.normal}</div>
            </div>
            <div className="font-semibold">Normal</div>
            <div className="text-sm">{stats.normalRate.toFixed(1)}%</div>
          </div>
          <div className="bg-gradient-to-br from-amber-600 to-amber-700 rounded-xl p-6">
            <div className="flex justify-between mb-2">
              <AlertTriangle className="w-7 h-7" />
              <div className="text-3xl font-bold">{stats.alert}</div>
            </div>
            <div className="font-semibold">Alert</div>
            <div className="text-sm">{stats.alertRate.toFixed(1)}%</div>
          </div>
          <div className="bg-gradient-to-br from-red-600 to-red-700 rounded-xl p-6">
            <div className="flex justify-between mb-2">
              <AlertCircle className="w-7 h-7" />
              <div className="text-3xl font-bold">{stats.critical}</div>
            </div>
            <div className="font-semibold">Critical</div>
            <div className="text-sm">{stats.criticalRate.toFixed(1)}%</div>
          </div>
          <div className="bg-gradient-to-br from-blue-600 to-blue-700 rounded-xl p-6">
            <div className="flex justify-between mb-2">
              <Activity className="w-7 h-7" />
              <div className="text-3xl font-bold">{stats.total}</div>
            </div>
            <div className="font-semibold">Total</div>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-slate-800/50 rounded-xl p-4 border border-slate-700">
            <Thermometer className="w-5 h-5 text-red-400 mb-2" />
            <p className="text-xs text-slate-400">Temperature</p>
            <p className="text-lg font-bold">{stats.avgTemp.toFixed(1)}°C</p>
          </div>
          <div className="bg-slate-800/50 rounded-xl p-4 border border-slate-700">
            <Droplets className="w-5 h-5 text-blue-400 mb-2" />
            <p className="text-xs text-slate-400">Humidity</p>
            <p className="text-lg font-bold">{stats.avgRH.toFixed(1)}%</p>
          </div>
          <div className="bg-slate-800/50 rounded-xl p-4 border border-slate-700">
            <Wind className="w-5 h-5 text-purple-400 mb-2" />
            <p className="text-xs text-slate-400">Pressure</p>
            <p className="text-lg font-bold">{stats.avgDP.toFixed(1)} Pa</p>
          </div>
          <div className="bg-slate-800/50 rounded-xl p-4 border border-slate-700">
            <TrendingUp className="w-5 h-5 text-green-400 mb-2" />
            <p className="text-xs text-slate-400">ACH</p>
            <p className="text-lg font-bold">{stats.avgACH.toFixed(0)}/hr</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-slate-800/50 rounded-xl p-6 border border-slate-700">
            <h3 className="text-lg font-semibold mb-4">Status Distribution</h3>
            <ResponsiveContainer width="100%" height={250}>
              <PieChart>
                <Pie data={statusDist} cx="50%" cy="50%" outerRadius={80} dataKey="value" label={({name, percent}) => `${name}: ${(percent * 100).toFixed(0)}%`}>
                  {statusDist.map((e, i) => <Cell key={i} fill={e.color} />)}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="bg-slate-800/50 rounded-xl p-6 border border-slate-700">
            <h3 className="text-lg font-semibold mb-4">Grade Breakdown</h3>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={gradeBreak}>
                <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                <XAxis dataKey="grade" stroke="#9ca3af" />
                <YAxis stroke="#9ca3af" />
                <Tooltip contentStyle={{backgroundColor: '#1e293b', border: '1px solid #475569'}} />
                <Bar dataKey="normal" stackId="a" fill="#10b981" />
                <Bar dataKey="alert" stackId="a" fill="#f59e0b" />
                <Bar dataKey="critical" stackId="a" fill="#ef4444" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-slate-800/50 rounded-xl p-6 border border-slate-700">
          <h3 className="text-lg font-semibold mb-4">Environmental Trends</h3>
          <ResponsiveContainer width="100%" height={300}>
            <AreaChart data={trends}>
              <defs>
                <linearGradient id="colorTemp" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#ef4444" stopOpacity={0.8}/>
                  <stop offset="95%" stopColor="#ef4444" stopOpacity={0}/>
                </linearGradient>
                <linearGradient id="colorHumidity" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.8}/>
                  <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                </linearGradient>
                <linearGradient id="colorPressure" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.8}/>
                  <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
              <XAxis dataKey="time" stroke="#9ca3af" />
              <YAxis stroke="#9ca3af" />
              <Tooltip contentStyle={{backgroundColor: '#1e293b', border: '1px solid #475569'}} />
              <Legend />
              <Area type="monotone" dataKey="temperature" stroke="#ef4444" fillOpacity={1} fill="url(#colorTemp)" name="Temp (°C)" />
              <Area type="monotone" dataKey="humidity" stroke="#3b82f6" fillOpacity={1} fill="url(#colorHumidity)" name="RH (%)" />
              <Area type="monotone" dataKey="pressure" stroke="#8b5cf6" fillOpacity={1} fill="url(#colorPressure)" name="DP (Pa)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-slate-800/50 rounded-xl p-6 border border-slate-700">
          <h3 className="text-lg font-semibold mb-4">Recent Alerts</h3>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-700">
                  <th className="text-left py-2 px-3 text-xs text-slate-400">Time</th>
                  <th className="text-left py-2 px-3 text-xs text-slate-400">Site</th>
                  <th className="text-left py-2 px-3 text-xs text-slate-400">Room</th>
                  <th className="text-left py-2 px-3 text-xs text-slate-400">Grade</th>
                  <th className="text-left py-2 px-3 text-xs text-slate-400">Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredData.filter(d => d.status !== 'NORMAL').slice(0, 10).map((item, idx) => (
                  <tr key={idx} className="border-b border-slate-700/50 hover:bg-slate-700/30">
                    <td className="py-2 px-3 text-xs">{new Date(item.timestamp).toLocaleTimeString()}</td>
                    <td className="py-2 px-3 text-xs">{item.site}</td>
                    <td className="py-2 px-3 text-xs">{item.room.replace(/_/g, ' ')}</td>
                    <td className="py-2 px-3 text-xs">
                      <span className="px-2 py-1 rounded-full bg-blue-500/20 text-blue-300">Grade {item.grade}</span>
                    </td>
                    <td className="py-2 px-3 text-xs">
                      <span className={`px-2 py-1 rounded-full ${item.status === 'CRITICAL_ALERT' ? 'bg-red-500/20 text-red-300' : 'bg-amber-500/20 text-amber-300'}`}>
                        {item.status.replace(/_/g, ' ')}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

// ==================== ENVIRONMENTAL MONITORING DASHBOARD ====================
const EnvironmentalMonitoringDashboard = () => {
  const [activeTab, setActiveTab] = useState('overview');
  const [data, setData] = useState({
    nonViableParticles: [],
    viableAir: [],
    surfaceContact: [],
    personnelMonitoring: []
  });
  const [filters, setFilters] = useState({
    grade: 'All',
    site: 'All',
    state: 'All',
    room: 'All'
  });

  const gmplLimits = {
    A: { atRest: { p05: 3520, p50: 20, viable: 1, surface: 3, personnel: 3 }, operational: { p05: 3520, p50: 20, viable: 1, surface: 3, personnel: 3 } },
    B: { atRest: { p05: 3520, p50: 29, viable: 10, surface: 10, personnel: 5 }, operational: { p05: 352000, p50: 2900, viable: 10, surface: 10, personnel: 5 } },
    C: { atRest: { p05: 352000, p50: 2900, viable: 100, surface: 50, personnel: 25 }, operational: { p05: 3520000, p50: 29000, viable: 100, surface: 50, personnel: 25 } },
    D: { atRest: { p05: 3520000, p50: 29000, viable: 200, surface: 100, personnel: 50 }, operational: { p05: null, p50: null, viable: 200, surface: 100, personnel: 50 } }
  };

  useEffect(() => {
    const sites = ['ARE-DXB-Plant', 'ARE-SHJ-WH', 'OMN-MCT-Plant'];
    const rooms = ['Filling_L1', 'Background_B', 'Compounding_C', 'Weighing_D'];
    const grades = ['A', 'B', 'C', 'D'];
    const states = ['At-rest', 'Operational'];
    
    const nvpData = [];
    for (let i = 0; i < 50; i++) {
      const grade = grades[i % 4];
      const state = states[i % 2];
      const limits = gmplLimits[grade][state === 'At-rest' ? 'atRest' : 'operational'];
      const count05 = Math.floor(Math.random() * 1000000);
      const count50 = Math.floor(Math.random() * 10000);
      
      nvpData.push({
        id: 'NVP-' + String(i + 1).padStart(3, '0'),
        date: new Date(2025, 8, (i % 30) + 1).toISOString(),
        site: sites[i % 3],
        room: rooms[i % 4],
        grade: grade,
        state: state,
        count_0_5: count05,
        count_5_0: count50,
        alert_0_5: count05 > limits.p05 && count05 <= limits.p05 * 1.2,
        action_0_5: count05 > limits.p05 * 1.2,
        alert_5_0: count50 > limits.p50 && count50 <= limits.p50 * 1.2,
        action_5_0: count50 > limits.p50 * 1.2,
        status_0_5: count05 > limits.p05 * 1.2 ? 'ACTION' : count05 > limits.p05 ? 'ALERT' : 'OK',
        status_5_0: count50 > limits.p50 * 1.2 ? 'ACTION' : count50 > limits.p50 ? 'ALERT' : 'OK'
      });
    }

    const organisms = ['Staphylococcus sp.', 'Bacillus sp.', 'Micrococcus sp.', 'Yeast', 'Mold'];
    const viableData = [];
    
    for (let i = 0; i < 50; i++) {
      const grade = grades[i % 4];
      const state = states[i % 2];
      const limits = gmplLimits[grade][state === 'At-rest' ? 'atRest' : 'operational'];
      const cfu = Math.floor(Math.random() * 150);
      
      viableData.push({
        id: 'VA-' + String(i + 1).padStart(3, '0'),
        date: new Date(2025, 8, (i % 30) + 1).toISOString(),
        site: sites[i % 3],
        room: rooms[i % 4],
        grade: grade,
        state: state,
        monitoringType: i % 2 === 0 ? 'Air Sampler' : 'Settle Plates',
        cfu: cfu,
        organism: organisms[i % 5],
        sentinelFlag: organisms[i % 5] === 'Mold' && Math.random() > 0.8,
        alert: cfu > limits.viable && cfu <= limits.viable * 1.5,
        action: cfu > limits.viable * 1.5,
        status: cfu > limits.viable * 1.5 ? 'ACTION' : cfu > limits.viable ? 'ALERT' : 'OK'
      });
    }

    const surfaceData = [];
    for (let i = 0; i < 50; i++) {
      const grade = grades[i % 4];
      const limits = gmplLimits[grade].atRest;
      const cfu = Math.floor(Math.random() * 100);
      
      surfaceData.push({
        id: 'SC-' + String(i + 1).padStart(3, '0'),
        date: new Date(2025, 8, (i % 30) + 1).toISOString(),
        site: sites[i % 3],
        room: rooms[i % 4],
        grade: grade,
        surfaceType: ['Floor', 'Door handle', 'Equipment panel'][i % 3],
        cfu: cfu,
        alert: cfu > limits.surface && cfu <= limits.surface * 1.5,
        action: cfu > limits.surface * 1.5,
        status: cfu > limits.surface * 1.5 ? 'ACTION' : cfu > limits.surface ? 'ALERT' : 'OK'
      });
    }

    const personnelData = [];
    for (let i = 0; i < 50; i++) {
      const grade = grades[i % 4];
      const limits = gmplLimits[grade].atRest;
      const cfu = Math.floor(Math.random() * 25);
      const mediaFail = cfu > 0 && Math.random() > 0.9;
      
      personnelData.push({
        id: 'PM-' + String(i + 1).padStart(3, '0'),
        date: new Date(2025, 8, (i % 30) + 1).toISOString(),
        site: sites[i % 3],
        room: rooms[i % 4],
        grade: grade,
        operatorId: 'OP-' + String((i % 20) + 1).padStart(3, '0'),
        role: ['Operator', 'Supervisor', 'QA'][i % 3],
        cfu: cfu,
        mediaFillFail: mediaFail,
        alert: cfu > limits.personnel && cfu <= limits.personnel * 1.5,
        action: cfu > limits.personnel * 1.5 || mediaFail,
        status: cfu > limits.personnel * 1.5 || mediaFail ? 'ACTION' : cfu > limits.personnel ? 'ALERT' : 'OK'
      });
    }

    setData({
      nonViableParticles: nvpData,
      viableAir: viableData,
      surfaceContact: surfaceData,
      personnelMonitoring: personnelData
    });
  }, []);

  useEffect(() => {
    const handleSetTab = (event) => {
      if (event.detail && event.detail.tab) {
        setActiveTab(event.detail.tab);
      }
    };
    
    window.addEventListener('setEMTab', handleSetTab);
    return () => window.removeEventListener('setEMTab', handleSetTab);
  }, []);

  const filterData = (dataset) => {
    return dataset.filter(item => {
      const matchGrade = filters.grade === 'All' || item.grade === filters.grade;
      const matchSite = filters.site === 'All' || item.site === filters.site;
      const matchState = filters.state === 'All' || item.state === filters.state;
      const matchRoom = filters.room === 'All' || item.room === filters.room;
      return matchGrade && matchSite && matchState && matchRoom;
    });
  };

  const calculateKPIs = () => {
    const all = data.nonViableParticles.concat(data.viableAir, data.surfaceContact, data.personnelMonitoring);
    const filtered = all.filter(item => {
      const matchGrade = filters.grade === 'All' || item.grade === filters.grade;
      const matchSite = filters.site === 'All' || item.site === filters.site;
      return matchGrade && matchSite;
    });
    
    const total = filtered.length;
    const alerts = filtered.filter(item => {
      return item.status === 'ALERT' || item.status_0_5 === 'ALERT' || item.status_5_0 === 'ALERT' || item.alert;
    }).length;
    const actions = filtered.filter(item => {
      return item.status === 'ACTION' || item.status_0_5 === 'ACTION' || item.status_5_0 === 'ACTION' || item.action;
    }).length;
    
    return {
      total: total,
      alerts: alerts,
      actions: actions,
      compliance: total > 0 ? ((total - alerts - actions) / total * 100).toFixed(1) : '0'
    };
  };

  const renderOverview = () => {
    const kpis = calculateKPIs();
    
    const complianceByGrade = ['A', 'B', 'C', 'D'].map(grade => {
      const gradeData = data.nonViableParticles.concat(data.viableAir, data.surfaceContact, data.personnelMonitoring).filter(item => {
        return item.grade === grade;
      });
      const ok = gradeData.filter(item => {
        return (item.status === 'OK' || (item.status_0_5 === 'OK' && item.status_5_0 === 'OK')) && !item.alert && !item.action;
      }).length;
      return {
        name: 'Grade ' + grade,
        compliance: gradeData.length > 0 ? (ok / gradeData.length * 100).toFixed(1) : 0
      };
    });
    
    const exceedancesByCategory = [
      { name: 'Non-Viable', alerts: data.nonViableParticles.filter(i => i.alert_0_5 || i.alert_5_0).length, actions: data.nonViableParticles.filter(i => i.action_0_5 || i.action_5_0).length },
      { name: 'Viable Air', alerts: data.viableAir.filter(i => i.alert).length, actions: data.viableAir.filter(i => i.action).length },
      { name: 'Surface', alerts: data.surfaceContact.filter(i => i.alert).length, actions: data.surfaceContact.filter(i => i.action).length },
      { name: 'Personnel', alerts: data.personnelMonitoring.filter(i => i.alert).length, actions: data.personnelMonitoring.filter(i => i.action).length }
    ];
    
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-4 gap-4">
          <div className="bg-white rounded-lg shadow p-6 border-l-4 border-blue-500">
            <p className="text-sm text-gray-600 font-medium">Total Samples</p>
            <p className="text-3xl font-bold text-gray-900 mt-1">{kpis.total}</p>
          </div>
          <div className="bg-white rounded-lg shadow p-6 border-l-4 border-green-500">
            <p className="text-sm text-gray-600 font-medium">Compliance Rate</p>
            <p className="text-3xl font-bold text-gray-900 mt-1">{kpis.compliance}%</p>
          </div>
          <div className="bg-white rounded-lg shadow p-6 border-l-4 border-amber-500">
            <p className="text-sm text-gray-600 font-medium">Alert Exceedances</p>
            <p className="text-3xl font-bold text-gray-900 mt-1">{kpis.alerts}</p>
          </div>
          <div className="bg-white rounded-lg shadow p-6 border-l-4 border-red-500">
            <p className="text-sm text-gray-600 font-medium">Action Exceedances</p>
            <p className="text-3xl font-bold text-gray-900 mt-1">{kpis.actions}</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-6">
          <div className="bg-white rounded-lg shadow p-6">
            <h3 className="text-lg font-semibold text-gray-800 mb-4">Compliance by Grade</h3>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={complianceByGrade}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="compliance" fill="#3b82f6" name="Compliance %" />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="bg-white rounded-lg shadow p-6">
            <h3 className="text-lg font-semibold text-gray-800 mb-4">Exceedances by Category</h3>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={exceedancesByCategory}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Bar dataKey="alerts" fill="#f59e0b" name="Alerts" />
                <Bar dataKey="actions" fill="#ef4444" name="Actions" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    );
  };

  const renderDataTable = (dataset, columns) => {
    const filteredData = filterData(dataset);

    return (
      <div className="bg-white rounded-lg shadow overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                {columns.map(col => (
                  <th key={col.key} className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">{col.label}</th>
                ))}
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {filteredData.slice(0, 20).map(row => (
                <tr key={row.id} className="hover:bg-gray-50">
                  {columns.map(col => (
                    <td key={col.key} className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {col.render ? col.render(row) : row[col.key]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {filteredData.length === 0 && <div className="text-center py-12 text-gray-500">No data available</div>}
        {filteredData.length > 20 && <div className="bg-gray-50 px-6 py-3 text-sm text-gray-600">Showing 20 of {filteredData.length} records</div>}
      </div>
    );
  };

  const renderNonViableParticles = () => {
    const columns = [
      { key: 'id', label: 'ID' },
      { key: 'date', label: 'Date', render: (row) => new Date(row.date).toLocaleDateString() },
      { key: 'site', label: 'Site' },
      { key: 'grade', label: 'Grade' },
      { key: 'state', label: 'State' },
      { key: 'count_0_5', label: '0.5µm', render: (row) => row.count_0_5.toLocaleString() },
      { 
        key: 'status_0_5', 
        label: 'Status',
        render: (row) => {
          const cls = row.status_0_5 === 'ACTION' ? 'bg-red-100 text-red-800' : row.status_0_5 === 'ALERT' ? 'bg-amber-100 text-amber-800' : 'bg-green-100 text-green-800';
          return <span className={`px-2 py-1 rounded text-xs font-semibold ${cls}`}>{row.status_0_5}</span>;
        }
      }
    ];

    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
            <Wind className="w-8 h-8 text-purple-600" />
            Non-Viable Particles (EU GMP Annex 1)
          </h2>
          <div className="text-sm text-gray-600">Total: {filterData(data.nonViableParticles).length}</div>
        </div>
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <p className="text-sm text-blue-800">
            <strong>Regulatory: </strong>
            Particle counts per ISO 14644. Alert limits based on statistical P75, Action limits at P95.
          </p>
        </div>
        {renderDataTable(data.nonViableParticles, columns)}
      </div>
    );
  };

  const renderViableAir = () => {
    const columns = [
      { key: 'id', label: 'ID' },
      { key: 'date', label: 'Date', render: (row) => new Date(row.date).toLocaleDateString() },
      { key: 'site', label: 'Site' },
      { key: 'grade', label: 'Grade' },
      { key: 'monitoringType', label: 'Type' },
      { key: 'cfu', label: 'CFU' },
      { key: 'organism', label: 'Organism' },
      { 
        key: 'status', 
        label: 'Status',
        render: (row) => {
          const cls = row.status === 'ACTION' ? 'bg-red-100 text-red-800' : row.status === 'ALERT' ? 'bg-amber-100 text-amber-800' : 'bg-green-100 text-green-800';
          return <span className={`px-2 py-1 rounded text-xs font-semibold ${cls}`}>{row.status}</span>;
        }
      }
    ];

    const sentinels = data.viableAir.filter(item => item.sentinelFlag);

    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
            <Droplets className="w-8 h-8 text-cyan-600" />
            Viable Air Monitoring
          </h2>
          <div className="text-sm text-gray-600">Total: {filterData(data.viableAir).length}</div>
        </div>
        {sentinels.length > 0 && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
            <p className="text-sm text-red-800">
              <strong>Sentinel Alert: </strong>
              {sentinels.length} sentinel organism(s) detected. Immediate investigation required per Annex 1 4.31.
            </p>
          </div>
        )}
        {renderDataTable(data.viableAir, columns)}
      </div>
    );
  };

  const renderSurfaceContact = () => {
    const columns = [
      { key: 'id', label: 'ID' },
      { key: 'date', label: 'Date', render: (row) => new Date(row.date).toLocaleDateString() },
      { key: 'site', label: 'Site' },
      { key: 'grade', label: 'Grade' },
      { key: 'surfaceType', label: 'Surface' },
      { key: 'cfu', label: 'CFU' },
      { 
        key: 'status', 
        label: 'Status',
        render: (row) => {
          const cls = row.status === 'ACTION' ? 'bg-red-100 text-red-800' : row.status === 'ALERT' ? 'bg-amber-100 text-amber-800' : 'bg-green-100 text-green-800';
          return <span className={`px-2 py-1 rounded text-xs font-semibold ${cls}`}>{row.status}</span>;
        }
      }
    ];

    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
            <Activity className="w-8 h-8 text-green-600" />
            Surface Contact Monitoring
          </h2>
          <div className="text-sm text-gray-600">Total: {filterData(data.surfaceContact).length}</div>
        </div>
        {renderDataTable(data.surfaceContact, columns)}
      </div>
    );
  };

  const renderPersonnelMonitoring = () => {
    const columns = [
      { key: 'id', label: 'ID' },
      { key: 'operatorId', label: 'Operator' },
      { key: 'date', label: 'Date', render: (row) => new Date(row.date).toLocaleDateString() },
      { key: 'grade', label: 'Grade' },
      { key: 'role', label: 'Role' },
      { key: 'cfu', label: 'CFU' },
      { 
        key: 'mediaFillFail', 
        label: 'Media Fill',
        render: (row) => {
          return row.mediaFillFail ? <span className="px-2 py-1 rounded text-xs font-semibold bg-red-100 text-red-800">FAIL</span> : <span className="text-gray-400">-</span>;
        }
      },
      { 
        key: 'status', 
        label: 'Status',
        render: (row) => {
          const cls = row.status === 'ACTION' ? 'bg-red-100 text-red-800' : row.status === 'ALERT' ? 'bg-amber-100 text-amber-800' : 'bg-green-100 text-green-800';
          return <span className={`px-2 py-1 rounded text-xs font-semibold ${cls}`}>{row.status}</span>;
        }
      }
    ];

    const disqualified = data.personnelMonitoring.filter(item => item.status === 'ACTION' || item.mediaFillFail);

    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
            <Users className="w-8 h-8 text-amber-600" />
            Personnel Monitoring
          </h2>
          <div className="text-sm text-gray-600">Total: {filterData(data.personnelMonitoring).length}</div>
        </div>
        {disqualified.length > 0 && (
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
            <p className="text-sm text-amber-800">
              <strong>Personnel Action Required: </strong>
              {disqualified.length} operator(s) require requalification per Annex 1 4.18, 4.31.
            </p>
          </div>
        )}
        {renderDataTable(data.personnelMonitoring, columns)}
      </div>
    );
  };

  const tabs = [
    { id: 'overview', label: 'Overview', icon: TrendingUp },
    { id: 'nonviable', label: 'Non-Viable Particles', icon: Wind },
    { id: 'viable', label: 'Viable Air', icon: Droplets },
    { id: 'surface', label: 'Surface Contact', icon: Activity },
    { id: 'personnel', label: 'Personnel', icon: Users }
  ];

  const allSites = data.nonViableParticles.concat(data.viableAir).map(item => item.site);
  const uniqueSites = {};
  allSites.forEach(site => { uniqueSites[site] = true; });
  const sites = ['All'].concat(Object.keys(uniqueSites));

  const allRooms = data.nonViableParticles.concat(data.viableAir).map(item => item.room);
  const uniqueRooms = {};
  allRooms.forEach(room => { uniqueRooms[room] = true; });
  const rooms = ['All'].concat(Object.keys(uniqueRooms));

  return (
    <div className="min-h-screen bg-gray-100">
      <div className="bg-gradient-to-r from-blue-600 to-blue-800 text-white shadow-lg">
        <div className="max-w-7xl mx-auto px-6 py-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold">Environmental Monitoring System</h1>
              <p className="text-blue-100 mt-1">EU GMP Annex 1 (2022) Compliance Dashboard</p>
            </div>
          </div>
        </div>
      </div>
      <div className="bg-white shadow">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex gap-4 items-center flex-wrap">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Grade</label>
              <select 
                value={filters.grade} 
                onChange={(e) => setFilters(prev => ({...prev, grade: e.target.value}))}
                className="border border-gray-300 rounded px-3 py-2 text-sm"
              >
                <option>All</option>
                <option>A</option>
                <option>B</option>
                <option>C</option>
                <option>D</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Site</label>
              <select 
                value={filters.site} 
                onChange={(e) => setFilters(prev => ({...prev, site: e.target.value}))}
                className="border border-gray-300 rounded px-3 py-2 text-sm"
              >
                {sites.map(site => <option key={site}>{site}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">State</label>
              <select 
                value={filters.state} 
                onChange={(e) => setFilters(prev => ({...prev, state: e.target.value}))}
                className="border border-gray-300 rounded px-3 py-2 text-sm"
              >
                <option>All</option>
                <option>At-rest</option>
                <option>Operational</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Room</label>
              <select 
                value={filters.room} 
                onChange={(e) => setFilters(prev => ({...prev, room: e.target.value}))}
                className="border border-gray-300 rounded px-3 py-2 text-sm"
              >
                {rooms.map(room => <option key={room}>{room}</option>)}
              </select>
            </div>
          </div>
        </div>
      </div>
      <div className="bg-white border-b">
        <div className="max-w-7xl mx-auto px-6">
          <nav className="flex space-x-1">
            {tabs.map(tab => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              const btnClass = isActive ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-600 hover:text-gray-800';
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-4 py-3 text-sm font-medium border-b-2 flex items-center gap-2 ${btnClass}`}
                >
                  <Icon className="w-4 h-4" />
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>
      </div>
      <div className="max-w-7xl mx-auto px-6 py-6">
        {activeTab === 'overview' && renderOverview()}
        {activeTab === 'nonviable' && renderNonViableParticles()}
        {activeTab === 'viable' && renderViableAir()}
        {activeTab === 'surface' && renderSurfaceContact()}
        {activeTab === 'personnel' && renderPersonnelMonitoring()}
      </div>
    </div>
  );
};

// ==================== PERSONNEL OVERVIEW ====================
const PersonnelOverview = ({ data }) => (
  <div className="space-y-6">
    <div className="grid grid-cols-4 gap-4">
      {data.kpis.slice(0, 8).map(kpi => <KPICard key={kpi.id} kpi={kpi} />)}
    </div>
    <div className="grid grid-cols-2 gap-6">
      <div className="bg-white rounded-lg shadow p-6">
        <h3 className="text-lg font-semibold mb-4">Behavioral Parameters</h3>
        <ResponsiveContainer width="100%" height={350}>
          <RadarChart data={data.behavioralParams}>
            <PolarGrid />
            <PolarAngleAxis dataKey="parameter" />
            <PolarRadiusAxis angle={90} domain={[0, 100]} />
            <Radar name="Current" dataKey="score" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.6} />
            <Radar name="Target" dataKey="target" stroke="#10b981" fill="#10b981" fillOpacity={0.3} />
            <Legend />
            <Tooltip />
          </RadarChart>
        </ResponsiveContainer>
      </div>
      <div className="bg-white rounded-lg shadow p-6">
        <h3 className="text-lg font-semibold mb-4">KPI Status</h3>
        <ResponsiveContainer width="100%" height={350}>
          <PieChart>
            <Pie
              data={[
                { name: 'Green', value: data.kpis.filter(k => k.status === 'GREEN').length, fill: '#10b981' },
                { name: 'Amber', value: data.kpis.filter(k => k.status === 'AMBER').length, fill: '#f59e0b' }
              ]}
              cx="50%" cy="50%" outerRadius={120}
              label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
            />
            <Tooltip />
          </PieChart>
        </ResponsiveContainer>
      </div>
    </div>
  </div>
);

// ==================== TRAINING EFFECTIVENESS ====================
const TrainingEffectiveness = ({ data }) => {
  const teiKPI = data.kpis.find(k => k.id === 'tei');
  const qualifiedCount = data.trainingRecords.filter(r => r.status === 'Qualified').length;
  const retrainingCount = data.trainingRecords.filter(r => r.status !== 'Qualified').length;
  const avgScore = Math.round(data.trainingRecords.reduce((sum, r) => sum + r.assessmentScore, 0) / data.trainingRecords.length);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-4 gap-4">
        <div className="bg-gradient-to-br from-blue-500 to-blue-600 text-white rounded-lg shadow p-6">
          <div className="text-3xl font-bold mb-1">{teiKPI?.current}%</div>
          <div className="text-blue-100 text-sm">Training Effectiveness Index</div>
        </div>
        <div className="bg-gradient-to-br from-green-500 to-green-600 text-white rounded-lg shadow p-6">
          <div className="text-3xl font-bold mb-1">{qualifiedCount}</div>
          <div className="text-green-100 text-sm">Qualified Operators</div>
        </div>
        <div className="bg-gradient-to-br from-amber-500 to-amber-600 text-white rounded-lg shadow p-6">
          <div className="text-3xl font-bold mb-1">{retrainingCount}</div>
          <div className="text-amber-100 text-sm">Require Retraining</div>
        </div>
        <div className="bg-gradient-to-br from-purple-500 to-purple-600 text-white rounded-lg shadow p-6">
          <div className="text-3xl font-bold mb-1">{avgScore}%</div>
          <div className="text-purple-100 text-sm">Avg Assessment Score</div>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200">
          <h3 className="text-lg font-semibold">Recent Training Records</h3>
        </div>
        <table className="min-w-full">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Operator</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Module</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Date</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">TEI</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {data.trainingRecords.slice(0, 10).map(r => (
              <tr key={r.id} className="hover:bg-gray-50">
                <td className="px-6 py-4 text-sm font-mono">{r.operatorId}</td>
                <td className="px-6 py-4 text-sm">{r.module}</td>
                <td className="px-6 py-4 text-sm">{r.completionDate}</td>
                <td className="px-6 py-4 text-sm font-bold">{r.tei}%</td>
                <td className="px-6 py-4 text-sm">
                  <span className={`px-2 py-1 rounded text-xs ${
                    r.status === 'Qualified' ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800'
                  }`}>
                    {r.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// ==================== COMPLIANCE MONITORING ====================
const ComplianceMonitoring = ({ data }) => (
  <div className="space-y-6">
    <div className="bg-white rounded-lg shadow overflow-hidden">
      <div className="px-6 py-4 border-b">
        <h3 className="text-lg font-semibold">Personnel EM Results</h3>
      </div>
      <table className="min-w-full">
        <thead className="bg-gray-50">
          <tr>
            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500">Date</th>
            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500">Operator</th>
            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500">Room</th>
            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500">Grade</th>
            <th className="px-6 py-3 text-center text-xs font-medium text-gray-500">CFU</th>
            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {data.emPersonnelData.slice(0, 15).map(r => (
            <tr key={r.id} className={r.status === 'ACTION' ? 'bg-red-50' : 'hover:bg-gray-50'}>
              <td className="px-6 py-4 text-sm">{r.date}</td>
              <td className="px-6 py-4 text-sm font-mono">{r.operatorId}</td>
              <td className="px-6 py-4 text-sm">{r.room}</td>
              <td className="px-6 py-4 text-sm font-semibold">Grade {r.grade}</td>
              <td className="px-6 py-4 text-sm text-center font-bold">{r.cfu}</td>
              <td className="px-6 py-4 text-sm">
                <span className={`px-2 py-1 rounded text-xs font-semibold ${
                  r.status === 'OK' ? 'bg-green-100 text-green-800' :
                  r.status === 'ALERT' ? 'bg-amber-100 text-amber-800' : 'bg-red-100 text-red-800'
                }`}>
                  {r.status}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </div>
);

// ==================== PERSONNEL DASHBOARD ====================
const PersonnelAwarenessDashboard = ({ data }) => {
  const [subTab, setSubTab] = useState('overview');

  return (
    <div>
      <div className="flex gap-2 mb-6 border-b">
        {[
          { id: 'overview', label: 'Overview', icon: Eye },
          { id: 'training', label: 'Training', icon: Award },
          { id: 'compliance', label: 'Compliance', icon: CheckCircle }
        ].map(tab => {
          const Icon = tab.icon;
          return (
            <button key={tab.id} onClick={() => setSubTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-3 font-medium ${
                subTab === tab.id ? 'text-blue-600 border-b-2 border-blue-600' : 'text-gray-600'
              }`}>
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>
      {subTab === 'overview' && <PersonnelOverview data={data} />}
      {subTab === 'training' && <TrainingEffectiveness data={data} />}
      {subTab === 'compliance' && <ComplianceMonitoring data={data} />}
    </div>
  );
};

// ==================== QRM OVERVIEW ====================
const RiskOverview = ({ data }) => {
  const totalRisks = data.risks.length;
  const { high, medium, low } = data.metrics.residualRiskDistribution;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-4 gap-4">
        <div className="bg-white rounded-lg shadow p-6">
          <div className="text-3xl font-bold">{totalRisks}</div>
          <div className="text-sm text-gray-600">Total Risks</div>
        </div>
        <div className="bg-white rounded-lg shadow p-6">
          <div className="text-3xl font-bold text-red-600">{high}</div>
          <div className="text-sm text-gray-600">High Severity</div>
        </div>
        <div className="bg-white rounded-lg shadow p-6">
          <div className="text-3xl font-bold text-green-600">{data.metrics.riskRegisterCoverage}%</div>
          <div className="text-sm text-gray-600">Coverage</div>
        </div>
        <div className="bg-white rounded-lg shadow p-6">
          <div className={`text-3xl font-bold ${data.metrics.topRiskDrift <= 0 ? 'text-green-600' : 'text-red-600'}`}>
            {data.metrics.topRiskDrift}
          </div>
          <div className="text-sm text-gray-600">Risk Drift</div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-6">
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold mb-4">Risk Distribution</h3>
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie data={[
                { name: 'High', value: high, fill: COLORS.status.red },
                { name: 'Medium', value: medium, fill: COLORS.status.amber },
                { name: 'Low', value: low, fill: COLORS.status.green }
              ]} cx="50%" cy="50%" outerRadius={100}
                label={({ name, value }) => `${name}: ${value}`} />
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold mb-4">Risk by Process</h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={[
              { process: 'Aseptic', count: data.risks.filter(r => r.process === 'Aseptic Filling').length },
              { process: 'Media', count: data.risks.filter(r => r.process === 'Media Prep').length },
              { process: 'Sterilization', count: data.risks.filter(r => r.process === 'Sterilization').length }
            ]}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="process" />
              <YAxis />
              <Tooltip />
              <Bar dataKey="count" fill="#3b82f6" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

// ==================== QRM DASHBOARD ====================
const QualityRiskManagementDashboard = ({ data }) => {
  const [subTab, setSubTab] = useState('overview');

  return (
    <div>
      <div className="flex gap-2 mb-6 border-b">
        {[
          { id: 'overview', label: 'Risk Overview', icon: Eye },
          { id: 'assessment', label: 'Assessment', icon: BarChart3 }
        ].map(tab => {
          const Icon = tab.icon;
          return (
            <button key={tab.id} onClick={() => setSubTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-3 font-medium ${
                subTab === tab.id ? 'text-amber-600 border-b-2 border-amber-600' : 'text-gray-600'
              }`}>
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>
      {subTab === 'overview' && <RiskOverview data={data} />}
      {subTab === 'assessment' && (
        <div className="bg-white rounded-lg shadow overflow-hidden">
          <div className="px-6 py-4 border-b">
            <h3 className="text-lg font-semibold">Risk Register (FMEA)</h3>
          </div>
          <table className="min-w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500">Risk ID</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500">Process</th>
                <th className="px-6 py-3 text-center text-xs font-medium text-gray-500">RPN</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500">Owner</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {data.risks.slice(0, 15).map(r => (
                <tr key={r.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 text-sm font-mono">{r.id}</td>
                  <td className="px-6 py-4 text-sm">{r.process}</td>
                  <td className="px-6 py-4 text-sm text-center">
                    <span className={`font-bold ${
                      r.rpn >= 100 ? 'text-red-600' : r.rpn >= 50 ? 'text-amber-600' : 'text-green-600'
                    }`}>{r.rpn}</span>
                  </td>
                  <td className="px-6 py-4 text-sm">{r.owner}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

// ==================== SCIENTIFIC DASHBOARD ====================
const ScientificKnowledgeDashboard = ({ data }) => {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-6">
        {data.domains.map(d => (
          <div key={d.name} className="bg-white rounded-lg shadow p-6">
            <div className="flex justify-between items-center mb-4">
              <h4 className="font-semibold">{d.name}</h4>
              <span className={`text-2xl font-bold ${d.score >= d.target ? 'text-green-600' : 'text-amber-600'}`}>
                {d.score}%
              </span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div className={`h-2 rounded-full ${d.score >= d.target ? 'bg-green-500' : 'bg-amber-500'}`}
                style={{ width: `${Math.min((d.score / d.target) * 100, 100)}%` }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// ==================== REPORTS DASHBOARD (ENHANCED WITH ADVANCED FEATURES) ====================
const ReportsDashboard = ({ personnelData, qrmData, scientificData }) => {
  const [reportView, setReportView] = useState('executive');
  const [dateFrom, setDateFrom] = useState('2025-09-01');
  const [dateTo, setDateTo] = useState('2025-10-10');
  const [selectedSite, setSelectedSite] = useState('all');
  const [selectedGrade, setSelectedGrade] = useState('all');
  const [selectedBuilding, setSelectedBuilding] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [trainingSearchTerm, setTrainingSearchTerm] = useState('');
  const [deviationSearchTerm, setDeviationSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [currentTrainingPage, setCurrentTrainingPage] = useState(1);
  const [currentDeviationPage, setCurrentDeviationPage] = useState(1);
  const [showExportModal, setShowExportModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [detailModalContent, setDetailModalContent] = useState(null);
  const [detailModalTitle, setDetailModalTitle] = useState('');
  const [alert, setAlert] = useState(null);
  const [activeOperationalTab, setActiveOperationalTab] = useState('em');
  const [lastUpdate, setLastUpdate] = useState(new Date().toLocaleString());
  const recordsPerPage = 10;

  // Update timestamp periodically
  useEffect(() => {
    const interval = setInterval(() => {
      setLastUpdate(new Date().toLocaleString());
    }, 60000);
    return () => clearInterval(interval);
  }, []);

  const showAlert = (type, message) => {
    setAlert({ type, message });
  };

  const openEMDetail = (record) => {
    setDetailModalTitle('Environmental Monitoring Details');
    setDetailModalContent(
      <div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <strong className="text-gray-700">Sample Date:</strong>
            <div className="mt-1">{record.date}</div>
          </div>
          <div>
            <strong className="text-gray-700">Site:</strong>
            <div className="mt-1">
              <span className="px-2 py-1 bg-blue-100 text-blue-800 rounded text-sm">{record.site}</span>
            </div>
          </div>
          <div>
            <strong className="text-gray-700">Location:</strong>
            <div className="mt-1">{record.room}</div>
          </div>
          <div>
            <strong className="text-gray-700">Cleanroom Grade:</strong>
            <div className="mt-1">
              <span className={`px-2 py-1 rounded text-sm font-semibold ${
                record.grade === 'A' ? 'bg-red-100 text-red-800' : 'bg-blue-100 text-blue-800'
              }`}>
                Grade {record.grade}
              </span>
            </div>
          </div>
          <div>
            <strong className="text-gray-700">CFU Count:</strong>
            <div className="mt-1">
              <span className={`text-2xl font-bold ${
                record.status === 'OK' ? 'text-green-600' : 'text-red-600'
              }`}>
                {record.cfu}
              </span>
            </div>
          </div>
          <div>
            <strong className="text-gray-700">Operator ID:</strong>
            <div className="mt-1 font-mono">{record.operatorId}</div>
          </div>
          <div>
            <strong className="text-gray-700">Status:</strong>
            <div className="mt-1">
              <span className={`px-3 py-1 rounded font-semibold ${
                record.status === 'OK' ? 'bg-green-100 text-green-800' :
                record.status === 'ALERT' ? 'bg-amber-100 text-amber-800' :
                'bg-red-100 text-red-800'
              }`}>
                {record.status}
              </span>
            </div>
          </div>
          <div>
            <strong className="text-gray-700">Sampled By:</strong>
            <div className="mt-1">OP-{Math.floor(Math.random() * 50) + 1}</div>
          </div>
        </div>
        <div className="mt-6">
          <strong className="text-gray-700">Investigation Notes:</strong>
          <div className="mt-2 bg-gray-50 p-4 rounded-lg text-sm text-gray-700">
            {record.status === 'ACTION' 
              ? 'Investigation initiated. Root cause analysis in progress. Area sanitized and resampled.' 
              : record.status === 'ALERT' 
              ? 'Trending monitored. Increased sampling frequency implemented.' 
              : 'No action required. Within acceptable limits.'}
          </div>
        </div>
        <div className="mt-6 flex gap-3">
          <button 
            onClick={() => setShowDetailModal(false)}
            className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
          >
            Close
          </button>
          <button 
            onClick={() => showAlert('success', 'Export functionality: Record would be downloaded as PDF')}
            className="px-4 py-2 bg-gray-200 text-gray-700 rounded hover:bg-gray-300"
          >
            Export PDF
          </button>
        </div>
      </div>
    );
    setShowDetailModal(true);
  };

  const sites = ['ARE-SHJ-WH', 'ARE-DXB-Plant', 'OMN-MCT-Plant', 'SAU-RYD-Facility'];

  const trainingTrendData = [
    { month: 'Jan', actual: 92, target: 95 },
    { month: 'Feb', actual: 89, target: 95 },
    { month: 'Mar', actual: 94, target: 95 },
    { month: 'Apr', actual: 91, target: 95 },
    { month: 'May', actual: 95, target: 95 },
    { month: 'Jun', actual: 96, target: 95 }
  ];

  const filteredEMData = personnelData.emPersonnelData.filter(record =>
    record.room.toLowerCase().includes(searchTerm.toLowerCase()) ||
    record.site.toLowerCase().includes(searchTerm.toLowerCase()) ||
    record.grade.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const paginatedEMData = filteredEMData.slice(
    (currentPage - 1) * recordsPerPage,
    currentPage * recordsPerPage
  );

  const totalPages = Math.ceil(filteredEMData.length / recordsPerPage);

  const Pagination = () => (
    <div className="flex justify-center items-center gap-2 mt-4">
      <button
        onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
        disabled={currentPage === 1}
        className="px-3 py-1 rounded bg-gray-200 disabled:opacity-50"
      >
        Previous
      </button>
      {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
        const page = currentPage <= 3 ? i + 1 : 
                     currentPage >= totalPages - 2 ? totalPages - 4 + i :
                     currentPage - 2 + i;
        if (page < 1 || page > totalPages) return null;
        return (
          <button
            key={page}
            onClick={() => setCurrentPage(page)}
            className={`px-3 py-1 rounded ${currentPage === page ? 'bg-blue-600 text-white' : 'bg-gray-200'}`}
          >
            {page}
          </button>
        );
      })}
      <button
        onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
        disabled={currentPage === totalPages}
        className="px-3 py-1 rounded bg-gray-200 disabled:opacity-50"
      >
        Next
      </button>
    </div>
  );

  return (
    <div className="space-y-6">
      {alert && <Alert type={alert.type} message={alert.message} onClose={() => setAlert(null)} />}

      <div className="bg-white rounded-lg shadow p-4">
        <div className="flex gap-2">
          {[
            { id: 'executive', label: 'Executive Overview', icon: TrendingUp },
            { id: 'operational', label: 'Operational Details', icon: FileSpreadsheet }
          ].map(view => {
            const Icon = view.icon;
            return (
              <button
                key={view.id}
                onClick={() => setReportView(view.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded font-medium ${
                  reportView === view.id ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600'
                }`}
              >
                <Icon className="w-4 h-4" />
                {view.label}
              </button>
            );
          })}
          <button
            onClick={() => setShowExportModal(true)}
            className="ml-auto flex items-center gap-2 px-4 py-2 rounded bg-green-600 text-white hover:bg-green-700"
          >
            <Download className="w-4 h-4" />
            Export Report
          </button>
        </div>
      </div>

      {reportView === 'executive' && (
        <div className="space-y-6">
          <div className="grid grid-cols-4 gap-4">
            <div className="bg-gradient-to-br from-blue-500 to-blue-600 text-white rounded-lg shadow p-6">
              <div className="text-3xl font-bold mb-1">{calculateFoundationScore(personnelData.compositeScore, qrmData.compositeScore, scientificData.compositeScore)}%</div>
              <div className="text-blue-100 text-sm">Overall CCS Score</div>
            </div>
            <div className="bg-gradient-to-br from-green-500 to-green-600 text-white rounded-lg shadow p-6">
              <div className="text-3xl font-bold mb-1">{sites.length}</div>
              <div className="text-green-100 text-sm">Active Sites</div>
            </div>
            <div className="bg-gradient-to-br from-purple-500 to-purple-600 text-white rounded-lg shadow p-6">
              <div className="text-3xl font-bold mb-1">16</div>
              <div className="text-purple-100 text-sm">Monitored Rooms</div>
            </div>
            <div className="bg-gradient-to-br from-amber-500 to-amber-600 text-white rounded-lg shadow p-6">
              <div className="text-3xl font-bold mb-1">98.2%</div>
              <div className="text-amber-100 text-sm">Training Compliance</div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-6">
            <div className="bg-white rounded-lg shadow p-6">
              <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-green-500"></div>
                Foundation Elements
              </h3>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart
                  data={[
                    { element: 'Scientific\nKnowledge', score: scientificData.compositeScore },
                    { element: 'Quality Risk\nManagement', score: qrmData.compositeScore },
                    { element: 'Personnel\nAwareness', score: personnelData.compositeScore }
                  ]}
                  layout="horizontal"
                >
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis type="number" domain={[0, 100]} />
                  <YAxis type="category" dataKey="element" width={100} />
                  <Tooltip />
                  <Bar dataKey="score" fill="#3b82f6" radius={[0, 8, 8, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="bg-white rounded-lg shadow p-6">
              <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-green-500"></div>
                Training Trend
              </h3>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={trainingTrendData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="month" />
                  <YAxis domain={[80, 100]} />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="actual" stroke="#3b82f6" strokeWidth={2} />
                  <Line type="monotone" dataKey="target" stroke="#ef4444" strokeDasharray="5 5" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>

            <div className="bg-white rounded-lg shadow p-6">
              <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-amber-500"></div>
                Risk Distribution
              </h3>
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={[
                      { name: 'Low (RPN<50)', value: 51.1, fill: '#27ae60' },
                      { name: 'Medium (50-100)', value: 33.8, fill: '#f39c12' },
                      { name: 'High (100-200)', value: 13.6, fill: '#e67e22' },
                      { name: 'Critical (>200)', value: 1.5, fill: '#e74c3c' }
                    ]}
                    cx="50%"
                    cy="50%"
                    outerRadius={100}
                    label={({ name, value }) => `${name}: ${value}%`}
                  />
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {reportView === 'operational' && (
        <div className="space-y-6">
          <div className="bg-white rounded-lg shadow p-4">
            <div className="grid grid-cols-4 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">From Date</label>
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">To Date</label>
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Site</label>
                <select
                  value={selectedSite}
                  onChange={(e) => setSelectedSite(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded"
                >
                  <option value="all">All Sites</option>
                  {sites.map(site => <option key={site} value={site}>{site}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Grade</label>
                <select
                  value={selectedGrade}
                  onChange={(e) => setSelectedGrade(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded"
                >
                  <option value="all">All Grades</option>
                  <option value="A">Grade A</option>
                  <option value="B">Grade B</option>
                  <option value="C">Grade C</option>
                  <option value="D">Grade D</option>
                </select>
              </div>
            </div>
            <div className="flex gap-2 mt-4">
              <button
                onClick={() => showAlert('success', 'Filters applied successfully')}
                className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
              >
                Apply Filters
              </button>
              <button
                onClick={() => {
                  setDateFrom('2025-09-01');
                  setDateTo('2025-10-10');
                  setSelectedSite('all');
                  setSelectedGrade('all');
                  showAlert('success', 'Filters reset to defaults');
                }}
                className="px-4 py-2 bg-gray-200 text-gray-700 rounded hover:bg-gray-300"
              >
                Reset
              </button>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow overflow-hidden">
            <div className="px-6 py-4 border-b flex justify-between items-center">
              <h3 className="text-lg font-semibold">Environmental Monitoring Results</h3>
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10 pr-4 py-2 border border-gray-300 rounded"
                />
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500">Date</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500">Site</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500">Room</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500">Grade</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500">Operator</th>
                    <th className="px-6 py-3 text-center text-xs font-medium text-gray-500">CFU</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500">Status</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {paginatedEMData.map(record => (
                    <tr key={record.id} className={record.status === 'ACTION' ? 'bg-red-50' : 'hover:bg-gray-50'}>
                      <td className="px-6 py-4 text-sm">{record.date}</td>
                      <td className="px-6 py-4 text-sm">
                        <span className="px-2 py-1 bg-blue-100 text-blue-800 rounded text-xs">
                          {record.site}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-sm">{record.room}</td>
                      <td className="px-6 py-4 text-sm">
                        <span className={`px-2 py-1 rounded text-xs font-semibold ${
                          record.grade === 'A' ? 'bg-red-100 text-red-800' :
                          record.grade === 'B' ? 'bg-amber-100 text-amber-800' :
                          'bg-blue-100 text-blue-800'
                        }`}>
                          Grade {record.grade}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-sm font-mono">{record.operatorId}</td>
                      <td className="px-6 py-4 text-sm text-center font-bold">{record.cfu}</td>
                      <td className="px-6 py-4 text-sm">
                        <span className={`px-2 py-1 rounded text-xs font-semibold ${
                          record.status === 'OK' ? 'bg-green-100 text-green-800' :
                          record.status === 'ALERT' ? 'bg-amber-100 text-amber-800' :
                          'bg-red-100 text-red-800'
                        }`}>
                          {record.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-sm">
                        <button
                          onClick={() => openEMDetail(record)}
                          className="px-3 py-1 bg-blue-600 text-white rounded text-xs hover:bg-blue-700 transition"
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination />
          </div>
        </div>
      )}

      {showExportModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-md">
            <div className="px-6 py-4 border-b flex justify-between items-center">
              <h3 className="text-lg font-semibold">Export Report</h3>
              <button onClick={() => setShowExportModal(false)} className="text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6">
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">Export Format</label>
                <select className="w-full px-3 py-2 border border-gray-300 rounded">
                  <option>PDF Report</option>
                  <option>Excel Spreadsheet</option>
                  <option>CSV Data</option>
                  <option>PowerPoint Presentation</option>
                </select>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    showAlert('success', 'Report exported successfully');
                    setShowExportModal(false);
                  }}
                  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
                >
                  Download
                </button>
                <button
                  onClick={() => setShowExportModal(false)}
                  className="flex-1 px-4 py-2 bg-gray-200 text-gray-700 rounded hover:bg-gray-300"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showDetailModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50" onClick={(e) => {
          if (e.target === e.currentTarget) setShowDetailModal(false);
        }}>
          <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b flex justify-between items-center sticky top-0 bg-white">
              <h3 className="text-lg font-semibold">{detailModalTitle}</h3>
              <button onClick={() => setShowDetailModal(false)} className="text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6">
              {detailModalContent}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// ==================== FOUNDATION ELEMENTS DASHBOARD ====================
const FoundationElementsDashboard = ({ onNavigate }) => {
  const [activeTab, setActiveTab] = useState('personnel');
  const [personnelData, setPersonnelData] = useState(null);
  const [qrmData, setQRMData] = useState(null);
  const [scientificData, setScientificData] = useState(null);
  const [filters, setFilters] = useState({ dateRange: 'last90days', site: 'All', department: 'All' });

  useEffect(() => {
    const kpis = [
      { id: 'tei', name: 'Training Effectiveness Index', current: 88, target: 85, unit: '%', 
        frequency: 'Monthly', owner: 'QA Training', trend: generateTrendData(90, 88, 3), status: 'GREEN' },
      { id: 'gowningCompliance', name: 'Gowning Compliance Rate', current: 96, target: 98, unit: '%',
        frequency: 'Weekly', owner: 'QA/Production', trend: generateTrendData(90, 96, 2), status: 'AMBER' },
      { id: 'rft', name: 'Right-First-Time Rate', current: 95, target: 97, unit: '%',
        frequency: 'Per batch', owner: 'Manufacturing', trend: generateTrendData(90, 95, 2), status: 'AMBER' },
      { id: 'capaEffectiveness', name: 'CAPA Effectiveness', current: 92, target: 90, unit: '%',
        frequency: 'Quarterly', owner: 'QA', trend: generateTrendData(90, 92, 3), status: 'GREEN' }
    ];

    const trainingRecords = Array.from({ length: 50 }, (_, i) => {
      const modules = ['Aseptic Technique', 'Gowning Qualification', 'GMP Basics'];
      const assessmentScore = Math.floor(70 + Math.random() * 30);
      const behaviorScore = Math.floor(75 + Math.random() * 25);
      const tei = Math.round((assessmentScore * 0.6 + behaviorScore * 0.4));
      return {
        id: `TR-${1000 + i}`,
        operatorId: `OP-${100 + Math.floor(Math.random() * 50)}`,
        module: modules[Math.floor(Math.random() * modules.length)],
        completionDate: new Date(Date.now() - Math.random() * 90 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        assessmentScore, behaviorScore, tei,
        status: tei >= 85 ? 'Qualified' : 'Retraining Required'
      };
    });

    const emPersonnelData = Array.from({ length: 100 }, (_, i) => {
      const grades = ['A', 'B', 'C'];
      const grade = grades[Math.floor(Math.random() * grades.length)];
      const cfu = Math.floor(Math.random() * 10);
      const limits = { A: { alert: 1, action: 1 }, B: { alert: 5, action: 5 }, C: { alert: 25, action: 25 } };
      const limit = limits[grade];
      const status = cfu >= limit.action ? 'ACTION' : cfu >= limit.alert ? 'ALERT' : 'OK';
      return {
        id: `EM-P-${2000 + i}`,
        date: new Date(Date.now() - Math.random() * 60 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        site: ['ARE-SHJ-WH', 'ARE-DXB-MFG'][Math.floor(Math.random() * 2)],
        room: ['Aseptic_Core', 'Fill_Room'][Math.floor(Math.random() * 2)],
        grade, operatorId: `OP-${100 + Math.floor(Math.random() * 50)}`, cfu, status
      };
    });

    setPersonnelData({
      kpis,
      behavioralParams: [
        { parameter: 'Speaking-Up Index', score: 85, target: 90 },
        { parameter: '5S Housekeeping', score: 92, target: 95 },
        { parameter: 'Psychological Safety', score: 82, target: 90 }
      ],
      trainingRecords,
      emPersonnelData,
      compositeScore: calculateCompositeScore(kpis)
    });

    const risks = Array.from({ length: 50 }, (_, i) => {
      const processes = ['Aseptic Filling', 'Media Prep', 'Sterilization'];
      const severity = Math.ceil(Math.random() * 5);
      const occurrence = Math.ceil(Math.random() * 5);
      const detectability = Math.ceil(Math.random() * 5);
      const rpn = severity * occurrence * detectability;
      return {
        id: `RISK-${3000 + i}`,
        process: processes[Math.floor(Math.random() * processes.length)],
        severity, occurrence, detectability, rpn,
        riskLevel: rpn >= 100 ? 'HIGH' : rpn >= 50 ? 'MEDIUM' : 'LOW',
        owner: ['QA Manager', 'Production Lead'][Math.floor(Math.random() * 2)]
      };
    });

    setQRMData({
      risks,
      metrics: {
        riskRegisterCoverage: 100,
        residualRiskDistribution: {
          high: risks.filter(r => r.riskLevel === 'HIGH').length,
          medium: risks.filter(r => r.riskLevel === 'MEDIUM').length,
          low: risks.filter(r => r.riskLevel === 'LOW').length
        },
        topRiskDrift: Math.floor(-10 + Math.random() * 20)
      },
      compositeScore: 92
    });

    setScientificData({
      domains: [
        { name: 'Cleanroom & HVAC Science', score: 92, target: 90 },
        { name: 'Microbiology', score: 95, target: 90 },
        { name: 'Data Integrity', score: 96, target: 90 }
      ],
      compositeScore: 91
    });
  }, [filters]);

  const foundationScore = useMemo(() => {
    if (!personnelData || !qrmData || !scientificData) return 0;
    return calculateFoundationScore(personnelData.compositeScore, qrmData.compositeScore, scientificData.compositeScore);
  }, [personnelData, qrmData, scientificData]);

  if (!personnelData || !qrmData || !scientificData) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <RefreshCw className="w-12 h-12 text-blue-600 animate-spin mx-auto mb-4" />
          <p className="text-gray-600">Loading Foundation Elements...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-gradient-to-r from-blue-600 to-indigo-700 text-white p-6 shadow-lg">
        <div className="max-w-7xl mx-auto">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-3xl font-bold mb-2">Foundation Elements Dashboard</h1>
              <p className="text-blue-100">Personnel • Quality Risk Management • Scientific Knowledge • Reports</p>
            </div>
            <div className="flex gap-4">
              <div className="bg-white/10 backdrop-blur rounded-lg p-4 text-center">
                <div className="text-2xl font-bold mb-1">{personnelData.compositeScore}%</div>
                <div className="text-xs text-blue-100">Personnel</div>
              </div>
              <div className="bg-white/10 backdrop-blur rounded-lg p-4 text-center">
                <div className="text-2xl font-bold mb-1">{qrmData.compositeScore}%</div>
                <div className="text-xs text-blue-100">QRM</div>
              </div>
              <div className="bg-white/10 backdrop-blur rounded-lg p-4 text-center">
                <div className="text-2xl font-bold mb-1">{scientificData.compositeScore}%</div>
                <div className="text-xs text-blue-100">Scientific</div>
              </div>
              <div className="bg-white/10 backdrop-blur rounded-lg p-6 text-center border-2 border-white/30">
                <div className="text-5xl font-bold mb-1">{foundationScore}%</div>
                <div className="text-sm text-blue-100">Overall</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white border-b sticky top-0 z-40 shadow-sm">
        <div className="max-w-7xl mx-auto">
          <div className="flex space-x-1">
            {[
              { id: 'personnel', label: 'Personnel Awareness', icon: Users },
              { id: 'qrm', label: 'Quality Risk Management', icon: Shield },
              { id: 'scientific', label: 'Scientific Knowledge', icon: Beaker },
              { id: 'reports', label: 'Reports & Analytics', icon: FileText }
            ].map(tab => {
              const Icon = tab.icon;
              return (
                <button key={tab.id} onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 px-6 py-4 font-medium transition-all relative ${
                    activeTab === tab.id ? 'text-blue-600 bg-blue-50' : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                  }`}>
                  <Icon className="w-5 h-5" />
                  {tab.label}
                  {activeTab === tab.id && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-600" />}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-6">
        {activeTab === 'personnel' && <PersonnelAwarenessDashboard data={personnelData} />}
        {activeTab === 'qrm' && <QualityRiskManagementDashboard data={qrmData} />}
        {activeTab === 'scientific' && <ScientificKnowledgeDashboard data={scientificData} />}
        {activeTab === 'reports' && <ReportsDashboard personnelData={personnelData} qrmData={qrmData} scientificData={scientificData} />}
      </div>
    </div>
  );
};

// ==================== MAIN CCS-eCTD FRAMEWORK COMPONENT ====================

// ==================== HVAC PID CONTROLLER COMPONENT ====================
const HVACPIDController: React.FC<{
  parameter: 'DP' | 'Temp' | 'RH' | 'ACH';
  data: HVACData[];
  onChangeControl: (change: ChangeControlRecord) => void;
}> = ({ parameter, data, onChangeControl }) => {
  const [pidParams, setPidParams] = useState<PIDParameters>({
    Kp: 1.0,
    Ki: 0.1,
    Kd: 0.05,
    setpoint: parameter === 'DP' ? 15 : parameter === 'Temp' ? 21 : parameter === 'RH' ? 50 : 50,
    processVariable: 0,
    error: 0,
    integral: 0,
    derivative: 0,
    output: 0
  });

  const [autoTuning, setAutoTuning] = useState(false);
  const [simulationRunning, setSimulationRunning] = useState(false);
  const [historicalData, setHistoricalData] = useState<Array<{time: number, pv: number, sp: number, output: number}>>([]);

  const getParameterValue = (record: HVACData): number => {
    switch(parameter) {
      case 'DP': return record.DP_Actual_Pa;
      case 'Temp': return record.Temp_Actual_C;
      case 'RH': return record.RH_Actual_percent;
      case 'ACH': return record.ACH_Actual;
    }
  };

  useEffect(() => {
    if (data.length > 0) {
      const latestValue = getParameterValue(data[data.length - 1]);
      setPidParams(prev => ({ ...prev, processVariable: latestValue }));
    }
  }, [data]);

  const runPIDSimulation = () => {
    setSimulationRunning(true);
    const simData: Array<{time: number, pv: number, sp: number, output: number}> = [];
    let currentParams = { ...pidParams };
    let currentPV = currentParams.processVariable;

    for (let t = 0; t < 100; t++) {
      const error = currentParams.setpoint - currentPV;
      currentParams.integral += error;
      const derivative = error - currentParams.error;
      currentParams.error = error;

      const output = calculatePIDOutput({
        ...currentParams,
        processVariable: currentPV
      });

      // Simulate system response
      currentPV += output * 0.1 + (Math.random() - 0.5) * 0.5;

      simData.push({
        time: t,
        pv: currentPV,
        sp: currentParams.setpoint,
        output: output
      });
    }

    setHistoricalData(simData);
    setSimulationRunning(false);
  };

  const handlePIDChange = (key: keyof PIDParameters, value: number) => {
    setPidParams(prev => ({ ...prev, [key]: value }));
  };

  const initiateChangeControl = () => {
    const changeRecord: ChangeControlRecord = {
      id: `CC-${Date.now()}`,
      changeType: 'PID Parameter Adjustment',
      description: `${parameter} PID Controller tuning adjustment`,
      justification: `Optimizing ${parameter} control for improved performance and stability`,
      riskAssessment: 'Low - Standard PID tuning procedure',
      status: 'Draft',
      priority: 'Medium',
      submittedBy: 'Quality Engineer',
      submittedDate: new Date().toISOString(),
      affectedSystems: [`HVAC ${parameter} Control Loop`],
      pidAdjustments: pidParams
    };
    
    onChangeControl(changeRecord);
  };

  return (
    <div className="bg-white rounded-lg shadow-lg p-6">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-xl font-bold text-gray-900 flex items-center gap-2">
          <Gauge className="w-6 h-6 text-blue-600" />
          {parameter} PID Controller
        </h3>
        <div className="flex gap-2">
          <button
            onClick={runPIDSimulation}
            disabled={simulationRunning}
            className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2"
          >
            <PlayCircle className="w-4 h-4" />
            {simulationRunning ? 'Simulating...' : 'Run Simulation'}
          </button>
          <button
            onClick={initiateChangeControl}
            className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 flex items-center gap-2"
          >
            <GitBranch className="w-4 h-4" />
            Change Control
          </button>
        </div>
      </div>

      {/* PID Parameters */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">Setpoint</label>
          <input
            type="number"
            step="0.1"
            value={pidParams.setpoint}
            onChange={(e) => handlePIDChange('setpoint', parseFloat(e.target.value))}
            className="w-full px-3 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">Kp (Proportional)</label>
          <input
            type="number"
            step="0.1"
            value={pidParams.Kp}
            onChange={(e) => handlePIDChange('Kp', parseFloat(e.target.value))}
            className="w-full px-3 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">Ki (Integral)</label>
          <input
            type="number"
            step="0.01"
            value={pidParams.Ki}
            onChange={(e) => handlePIDChange('Ki', parseFloat(e.target.value))}
            className="w-full px-3 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">Kd (Derivative)</label>
          <input
            type="number"
            step="0.01"
            value={pidParams.Kd}
            onChange={(e) => handlePIDChange('Kd', parseFloat(e.target.value))}
            className="w-full px-3 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>

      {/* Current Status */}
      <div className="bg-gray-50 rounded-lg p-4 mb-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div>
            <div className="text-sm text-gray-600">Process Variable</div>
            <div className="text-2xl font-bold text-blue-600">
              {pidParams.processVariable.toFixed(2)}
            </div>
          </div>
          <div>
            <div className="text-sm text-gray-600">Error</div>
            <div className="text-2xl font-bold text-amber-600">
              {(pidParams.setpoint - pidParams.processVariable).toFixed(2)}
            </div>
          </div>
          <div>
            <div className="text-sm text-gray-600">Output</div>
            <div className="text-2xl font-bold text-green-600">
              {pidParams.output.toFixed(2)}%
            </div>
          </div>
          <div>
            <div className="text-sm text-gray-600">Status</div>
            <div className={`text-lg font-bold ${Math.abs(pidParams.setpoint - pidParams.processVariable) < 1 ? 'text-green-600' : 'text-red-600'}`}>
              {Math.abs(pidParams.setpoint - pidParams.processVariable) < 1 ? 'In Control' : 'Out of Control'}
            </div>
          </div>
        </div>
      </div>

      {/* Simulation Results */}
      {historicalData.length > 0 && (
        <div className="mt-6">
          <h4 className="text-lg font-semibold mb-4">PID Response Simulation</h4>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={historicalData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="time" label={{ value: 'Time', position: 'insideBottom', offset: -5 }} />
              <YAxis label={{ value: 'Value', angle: -90, position: 'insideLeft' }} />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="sp" stroke="#8b5cf6" name="Setpoint" strokeWidth={2} />
              <Line type="monotone" dataKey="pv" stroke="#3b82f6" name="Process Variable" strokeWidth={2} />
              <Line type="monotone" dataKey="output" stroke="#10b981" name="Controller Output" strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* PID Tuning Guidelines */}
      <div className="mt-6 bg-blue-50 rounded-lg p-4">
        <h4 className="font-semibold text-blue-900 mb-2 flex items-center gap-2">
          <BookOpen className="w-4 h-4" />
          PID Tuning Guidelines (EU GMP Annex 1:2022 §9.2)
        </h4>
        <ul className="text-sm text-blue-800 space-y-1">
          <li>• <strong>Kp (Proportional):</strong> Immediate response to error. Too high = oscillation, too low = slow response</li>
          <li>• <strong>Ki (Integral):</strong> Eliminates steady-state error over time. Too high = overshoot and instability</li>
          <li>• <strong>Kd (Derivative):</strong> Dampens oscillations. Too high = noise amplification</li>
          <li>• All PID adjustments require formal Change Control and requalification per ISO 14644-2</li>
          <li>• Document baseline performance before making changes</li>
          <li>• Monitor for 24-48 hours after implementation to verify stability</li>
        </ul>
      </div>
    </div>
  );
};

// ==================== CHANGE CONTROL MANAGEMENT ====================
const ChangeControlManager: React.FC<{
  changes: ChangeControlRecord[];
  onUpdate: (change: ChangeControlRecord) => void;
}> = ({ changes, onUpdate }) => {
  const [selectedChange, setSelectedChange] = useState<ChangeControlRecord | null>(null);
  const [filterStatus, setFilterStatus] = useState<string>('All');

  const filteredChanges = changes.filter(c => 
    filterStatus === 'All' || c.status === filterStatus
  );

  const getStatusColor = (status: string) => {
    switch(status) {
      case 'Approved': return 'bg-green-100 text-green-800';
      case 'Under Review': return 'bg-blue-100 text-blue-800';
      case 'Implemented': return 'bg-purple-100 text-purple-800';
      case 'Rejected': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getPriorityColor = (priority: string) => {
    switch(priority) {
      case 'Critical': return 'text-red-600';
      case 'High': return 'text-orange-600';
      case 'Medium': return 'text-yellow-600';
      default: return 'text-green-600';
    }
  };

  return (
    <div className="bg-white rounded-lg shadow-lg p-6">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-xl font-bold text-gray-900 flex items-center gap-2">
          <GitBranch className="w-6 h-6 text-blue-600" />
          Change Control Management
        </h3>
        <div className="flex gap-2">
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="px-4 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option>All</option>
            <option>Draft</option>
            <option>Under Review</option>
            <option>Approved</option>
            <option>Implemented</option>
            <option>Rejected</option>
          </select>
        </div>
      </div>

      <div className="space-y-4">
        {filteredChanges.map(change => (
          <div
            key={change.id}
            className="border rounded-lg p-4 hover:shadow-md transition cursor-pointer"
            onClick={() => setSelectedChange(change)}
          >
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-2">
                  <span className="font-semibold text-gray-900">{change.id}</span>
                  <span className={`px-3 py-1 rounded-full text-xs font-medium ${getStatusColor(change.status)}`}>
                    {change.status}
                  </span>
                  <span className={`text-sm font-semibold ${getPriorityColor(change.priority)}`}>
                    {change.priority} Priority
                  </span>
                </div>
                <div className="text-sm text-gray-900 font-medium mb-1">{change.changeType}</div>
                <div className="text-sm text-gray-600 mb-2">{change.description}</div>
                <div className="flex gap-4 text-xs text-gray-500">
                  <span>Submitted: {new Date(change.submittedDate).toLocaleDateString()}</span>
                  <span>By: {change.submittedBy}</span>
                  {change.affectedSystems && (
                    <span>Systems: {change.affectedSystems.join(', ')}</span>
                  )}
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-gray-400" />
            </div>

            {change.pidAdjustments && (
              <div className="mt-3 bg-gray-50 rounded p-3">
                <div className="text-xs font-semibold text-gray-700 mb-2">PID Parameters:</div>
                <div className="grid grid-cols-4 gap-2 text-xs">
                  <div>Kp: {change.pidAdjustments.Kp.toFixed(2)}</div>
                  <div>Ki: {change.pidAdjustments.Ki.toFixed(3)}</div>
                  <div>Kd: {change.pidAdjustments.Kd.toFixed(3)}</div>
                  <div>SP: {change.pidAdjustments.setpoint.toFixed(1)}</div>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {selectedChange && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-bold">Change Control Details</h3>
              <button onClick={() => setSelectedChange(null)} className="text-gray-500 hover:text-gray-700">
                <X className="w-6 h-6" />
              </button>
            </div>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">Change ID</label>
                <div className="text-gray-900">{selectedChange.id}</div>
              </div>
              
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">Description</label>
                <div className="text-gray-900">{selectedChange.description}</div>
              </div>
              
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">Justification</label>
                <div className="text-gray-900">{selectedChange.justification}</div>
              </div>
              
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">Risk Assessment</label>
                <div className="text-gray-900">{selectedChange.riskAssessment}</div>
              </div>

              {selectedChange.pidAdjustments && (
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">PID Parameter Changes</label>
                  <div className="bg-gray-50 rounded p-4 grid grid-cols-2 gap-3">
                    <div>
                      <div className="text-xs text-gray-600">Setpoint</div>
                      <div className="font-semibold">{selectedChange.pidAdjustments.setpoint.toFixed(2)}</div>
                    </div>
                    <div>
                      <div className="text-xs text-gray-600">Kp (Proportional)</div>
                      <div className="font-semibold">{selectedChange.pidAdjustments.Kp.toFixed(3)}</div>
                    </div>
                    <div>
                      <div className="text-xs text-gray-600">Ki (Integral)</div>
                      <div className="font-semibold">{selectedChange.pidAdjustments.Ki.toFixed(3)}</div>
                    </div>
                    <div>
                      <div className="text-xs text-gray-600">Kd (Derivative)</div>
                      <div className="font-semibold">{selectedChange.pidAdjustments.Kd.toFixed(3)}</div>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex gap-3 pt-4">
                <button
                  onClick={() => {
                    onUpdate({ ...selectedChange, status: 'Approved' });
                    setSelectedChange(null);
                  }}
                  className="flex-1 px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700"
                >
                  Approve
                </button>
                <button
                  onClick={() => {
                    onUpdate({ ...selectedChange, status: 'Rejected' });
                    setSelectedChange(null);
                  }}
                  className="flex-1 px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700"
                >
                  Reject
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// ==================== CAPA MANAGEMENT ====================
const CAPAManager: React.FC<{
  capas: CAPARecord[];
  onUpdate: (capa: CAPARecord) => void;
  onAdd: (capa: CAPARecord) => void;
}> = ({ capas, onUpdate, onAdd }) => {
  const [selectedCAPA, setSelectedCAPA] = useState<CAPARecord | null>(null);
  const [filterType, setFilterType] = useState<string>('All');
  const [filterStatus, setFilterStatus] = useState<string>('All');
  const [showNewCAPAModal, setShowNewCAPAModal] = useState(false);
  const [newCAPA, setNewCAPA] = useState<Partial<CAPARecord>>({
    type: 'Corrective',
    status: 'Open',
    priority: 'Medium',
    description: '',
    rootCause: '',
    actionPlan: '',
    assignedTo: '',
    dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
  });

  const filteredCAPAs = capas.filter(c => 
    (filterType === 'All' || c.type === filterType) &&
    (filterStatus === 'All' || c.status === filterStatus)
  );

  const getStatusColor = (status: string) => {
    switch(status) {
      case 'Closed': return 'bg-green-100 text-green-800';
      case 'In Progress': return 'bg-blue-100 text-blue-800';
      case 'Under Review': return 'bg-yellow-100 text-yellow-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const handleCreateCAPA = () => {
    const capaToCreate: CAPARecord = {
      id: `CAPA-${new Date().getFullYear()}-${String(capas.length + 1).padStart(3, '0')}`,
      type: newCAPA.type as 'Corrective' | 'Preventive',
      description: newCAPA.description || '',
      rootCause: newCAPA.rootCause || '',
      actionPlan: newCAPA.actionPlan || '',
      status: 'Open',
      priority: newCAPA.priority as 'Low' | 'Medium' | 'High' | 'Critical',
      assignedTo: newCAPA.assignedTo || '',
      dueDate: newCAPA.dueDate || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      relatedValidation: newCAPA.relatedValidation
    };
    
    onAdd(capaToCreate);
    setShowNewCAPAModal(false);
    setNewCAPA({
      type: 'Corrective',
      status: 'Open',
      priority: 'Medium',
      description: '',
      rootCause: '',
      actionPlan: '',
      assignedTo: '',
      dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
    });
  };

  const handleUpdateStatus = (status: string) => {
    if (selectedCAPA) {
      onUpdate({ ...selectedCAPA, status: status as any });
      setSelectedCAPA(null);
    }
  };

  const handleCloseCAPA = () => {
    if (selectedCAPA) {
      onUpdate({ 
        ...selectedCAPA, 
        status: 'Closed',
        completedDate: new Date().toISOString(),
        effectiveness: 'Pending'
      });
      setSelectedCAPA(null);
    }
  };

  return (
    <div className="bg-white rounded-lg shadow-lg p-6">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-xl font-bold text-gray-900 flex items-center gap-2">
          <Target className="w-6 h-6 text-blue-600" />
          CAPA Management
        </h3>
        <div className="flex gap-2">
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="px-4 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option>All</option>
            <option>Corrective</option>
            <option>Preventive</option>
          </select>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="px-4 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option>All</option>
            <option>Open</option>
            <option>In Progress</option>
            <option>Under Review</option>
            <option>Closed</option>
          </select>
          <button 
            onClick={() => setShowNewCAPAModal(true)}
            className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            New CAPA
          </button>
        </div>
      </div>

      <div className="space-y-4">
        {filteredCAPAs.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            No CAPAs found matching the selected filters.
          </div>
        ) : (
          filteredCAPAs.map(capa => (
            <div
              key={capa.id}
              className="border rounded-lg p-4 hover:shadow-md transition cursor-pointer"
              onClick={() => setSelectedCAPA(capa)}
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <span className="font-semibold text-gray-900">{capa.id}</span>
                    <span className={`px-3 py-1 rounded-full text-xs font-medium ${getStatusColor(capa.status)}`}>
                      {capa.status}
                    </span>
                    <span className={`px-3 py-1 rounded-full text-xs font-medium ${capa.type === 'Corrective' ? 'bg-red-100 text-red-800' : 'bg-blue-100 text-blue-800'}`}>
                      {capa.type}
                    </span>
                    <span className={`px-2 py-1 rounded text-xs font-medium ${
                      capa.priority === 'Critical' ? 'bg-red-600 text-white' :
                      capa.priority === 'High' ? 'bg-orange-500 text-white' :
                      capa.priority === 'Medium' ? 'bg-yellow-500 text-white' :
                      'bg-green-500 text-white'
                    }`}>
                      {capa.priority}
                    </span>
                  </div>
                  <div className="text-sm text-gray-900 font-medium mb-1">{capa.description}</div>
                  <div className="text-sm text-gray-600 mb-2">Root Cause: {capa.rootCause}</div>
                  <div className="flex gap-4 text-xs text-gray-500">
                    <span>Assigned: {capa.assignedTo}</span>
                    <span>Due: {new Date(capa.dueDate).toLocaleDateString()}</span>
                    {capa.effectiveness && <span>Effectiveness: {capa.effectiveness}</span>}
                    {capa.relatedValidation && <span>Validation: {capa.relatedValidation}</span>}
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-gray-400" />
              </div>
            </div>
          ))
        )}
      </div>

      {/* CAPA Detail Modal */}
      {selectedCAPA && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-bold">CAPA Details</h3>
              <button onClick={() => setSelectedCAPA(null)} className="text-gray-500 hover:text-gray-700">
                <X className="w-6 h-6" />
              </button>
            </div>
            
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-gray-700">CAPA ID</label>
                  <p className="text-gray-900">{selectedCAPA.id}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-700">Type</label>
                  <p className="text-gray-900">{selectedCAPA.type}</p>
                </div>
              </div>

              <div>
                <label className="text-sm font-medium text-gray-700">Description</label>
                <p className="text-gray-900">{selectedCAPA.description}</p>
              </div>

              <div>
                <label className="text-sm font-medium text-gray-700">Root Cause</label>
                <p className="text-gray-900">{selectedCAPA.rootCause}</p>
              </div>

              <div>
                <label className="text-sm font-medium text-gray-700">Action Plan</label>
                <p className="text-gray-900">{selectedCAPA.actionPlan}</p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-gray-700">Assigned To</label>
                  <p className="text-gray-900">{selectedCAPA.assignedTo}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-700">Due Date</label>
                  <p className="text-gray-900">{new Date(selectedCAPA.dueDate).toLocaleDateString()}</p>
                </div>
              </div>

              {selectedCAPA.effectiveness && (
                <div>
                  <label className="text-sm font-medium text-gray-700">Effectiveness</label>
                  <span className={`inline-block px-3 py-1 rounded-full text-sm font-medium ${
                    selectedCAPA.effectiveness === 'Effective' ? 'bg-green-100 text-green-800' :
                    selectedCAPA.effectiveness === 'Partially Effective' ? 'bg-yellow-100 text-yellow-800' :
                    selectedCAPA.effectiveness === 'Not Effective' ? 'bg-red-100 text-red-800' :
                    'bg-gray-100 text-gray-800'
                  }`}>
                    {selectedCAPA.effectiveness}
                  </span>
                </div>
              )}

              <div className="flex gap-2 pt-4">
                {selectedCAPA.status !== 'Closed' && (
                  <>
                    <button
                      onClick={handleCloseCAPA}
                      className="flex-1 bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700"
                    >
                      Close CAPA
                    </button>
                    {selectedCAPA.status === 'Open' && (
                      <button
                        onClick={() => handleUpdateStatus('In Progress')}
                        className="flex-1 bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700"
                      >
                        Update Status
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* New CAPA Modal */}
      {showNewCAPAModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-bold">Create New CAPA</h3>
              <button onClick={() => setShowNewCAPAModal(false)} className="text-gray-500 hover:text-gray-700">
                <X className="w-6 h-6" />
              </button>
            </div>
            
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Type *</label>
                  <select
                    value={newCAPA.type}
                    onChange={(e) => setNewCAPA({...newCAPA, type: e.target.value as any})}
                    className="w-full px-3 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="Corrective">Corrective</option>
                    <option value="Preventive">Preventive</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Priority *</label>
                  <select
                    value={newCAPA.priority}
                    onChange={(e) => setNewCAPA({...newCAPA, priority: e.target.value as any})}
                    className="w-full px-3 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                    <option value="Critical">Critical</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Description *</label>
                <textarea
                  value={newCAPA.description}
                  onChange={(e) => setNewCAPA({...newCAPA, description: e.target.value})}
                  className="w-full px-3 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                  rows={3}
                  placeholder="Brief description of the issue or opportunity"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Root Cause *</label>
                <textarea
                  value={newCAPA.rootCause}
                  onChange={(e) => setNewCAPA({...newCAPA, rootCause: e.target.value})}
                  className="w-full px-3 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                  rows={3}
                  placeholder="Identified root cause (use 5 Why's, Fishbone, etc.)"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Action Plan *</label>
                <textarea
                  value={newCAPA.actionPlan}
                  onChange={(e) => setNewCAPA({...newCAPA, actionPlan: e.target.value})}
                  className="w-full px-3 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                  rows={4}
                  placeholder="Specific actions to address root cause"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Assigned To *</label>
                  <input
                    type="text"
                    value={newCAPA.assignedTo}
                    onChange={(e) => setNewCAPA({...newCAPA, assignedTo: e.target.value})}
                    className="w-full px-3 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="Person or team"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Due Date *</label>
                  <input
                    type="date"
                    value={newCAPA.dueDate}
                    onChange={(e) => setNewCAPA({...newCAPA, dueDate: e.target.value})}
                    className="w-full px-3 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Related Validation (Optional)</label>
                <select
                  value={newCAPA.relatedValidation || ''}
                  onChange={(e) => setNewCAPA({...newCAPA, relatedValidation: e.target.value || undefined})}
                  className="w-full px-3 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">None</option>
                  <option value="Trained Personnel">Trained Personnel</option>
                  <option value="Qualified Equipment">Qualified Equipment</option>
                  <option value="Verified Methods">Verified Methods</option>
                  <option value="Validated Facilities">Validated Facilities</option>
                </select>
              </div>

              <div className="flex gap-2 pt-4">
                <button
                  onClick={() => setShowNewCAPAModal(false)}
                  className="flex-1 bg-gray-300 text-gray-700 px-4 py-2 rounded hover:bg-gray-400"
                >
                  Cancel
                </button>
                <button
                  onClick={handleCreateCAPA}
                  disabled={!newCAPA.description || !newCAPA.rootCause || !newCAPA.actionPlan || !newCAPA.assignedTo}
                  className="flex-1 bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed"
                >
                  Create CAPA
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// ==================== TRENDING & SPC DASHBOARD ====================
const TrendingAndSPCDashboard: React.FC<{ hvacData: any[] }> = ({ hvacData }) => {
  const [selectedParameter, setSelectedParameter] = useState('DP');
  const [timeRange, setTimeRange] = useState('7days');
  
  // Calculate trending statistics
  const calculateTrend = (data: any[], param: string) => {
    if (!data || data.length === 0) return { mean: 0, stdDev: 0, cpk: 0, trend: 'stable' };
    
    const values = data.map(d => {
      switch(param) {
        case 'DP': return d.DP_Actual_Pa;
        case 'Temp': return d.Temp_Actual_C;
        case 'RH': return d.RH_Actual_percent;
        case 'ACH': return d.ACH_Actual;
        default: return 0;
      }
    });
    
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    const variance = values.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / values.length;
    const stdDev = Math.sqrt(variance);
    
    // Calculate Cpk (Process Capability Index)
    const usl = param === 'DP' ? 20 : param === 'Temp' ? 24 : param === 'RH' ? 60 : 60;
    const lsl = param === 'DP' ? 10 : param === 'Temp' ? 18 : param === 'RH' ? 30 : 30;
    const cpk = Math.min((usl - mean) / (3 * stdDev), (mean - lsl) / (3 * stdDev));
    
    // Determine trend
    const recentAvg = values.slice(0, 10).reduce((a, b) => a + b, 0) / 10;
    const olderAvg = values.slice(-10).reduce((a, b) => a + b, 0) / 10;
    const trend = Math.abs(recentAvg - olderAvg) < stdDev ? 'stable' : recentAvg > olderAvg ? 'increasing' : 'decreasing';
    
    return { mean, stdDev, cpk, trend };
  };
  
  const stats = calculateTrend(hvacData, selectedParameter);
  
  // Prepare control chart data
  const controlChartData = hvacData.slice(0, 30).map((d, i) => ({
    index: i + 1,
    value: selectedParameter === 'DP' ? d.DP_Actual_Pa : 
           selectedParameter === 'Temp' ? d.Temp_Actual_C :
           selectedParameter === 'RH' ? d.RH_Actual_percent : d.ACH_Actual,
    ucl: stats.mean + 3 * stats.stdDev,
    lcl: Math.max(0, stats.mean - 3 * stats.stdDev),
    mean: stats.mean,
    usl: selectedParameter === 'DP' ? 20 : selectedParameter === 'Temp' ? 24 : selectedParameter === 'RH' ? 60 : 60,
    lsl: selectedParameter === 'DP' ? 10 : selectedParameter === 'Temp' ? 18 : selectedParameter === 'RH' ? 30 : 30
  }));
  
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="text-xl font-bold text-gray-900 flex items-center gap-2">
          <TrendingUp className="w-6 h-6 text-blue-600" />
          Trending & Statistical Process Control
        </h3>
        <div className="flex gap-2">
          <select
            value={selectedParameter}
            onChange={(e) => setSelectedParameter(e.target.value)}
            className="px-4 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="DP">Differential Pressure</option>
            <option value="Temp">Temperature</option>
            <option value="RH">Relative Humidity</option>
            <option value="ACH">Air Changes/Hour</option>
          </select>
          <select
            value={timeRange}
            onChange={(e) => setTimeRange(e.target.value)}
            className="px-4 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="24hours">Last 24 Hours</option>
            <option value="7days">Last 7 Days</option>
            <option value="30days">Last 30 Days</option>
            <option value="90days">Last 90 Days</option>
          </select>
        </div>
      </div>
      
      {/* Statistics Cards */}
      <div className="grid grid-cols-4 gap-4">
        <div className="bg-white border rounded-lg p-4">
          <div className="text-sm text-gray-600 mb-1">Mean (Average)</div>
          <div className="text-2xl font-bold text-blue-600">{stats.mean.toFixed(2)}</div>
          <div className="text-xs text-gray-500 mt-1">
            {selectedParameter === 'DP' ? 'Pa' : selectedParameter === 'Temp' ? '°C' : selectedParameter === 'RH' ? '%' : '/hr'}
          </div>
        </div>
        
        <div className="bg-white border rounded-lg p-4">
          <div className="text-sm text-gray-600 mb-1">Std Deviation (σ)</div>
          <div className="text-2xl font-bold text-purple-600">{stats.stdDev.toFixed(3)}</div>
          <div className="text-xs text-gray-500 mt-1">Variability measure</div>
        </div>
        
        <div className="bg-white border rounded-lg p-4">
          <div className="text-sm text-gray-600 mb-1">Cpk Index</div>
          <div className={`text-2xl font-bold ${stats.cpk >= 1.33 ? 'text-green-600' : stats.cpk >= 1.0 ? 'text-yellow-600' : 'text-red-600'}`}>
            {stats.cpk.toFixed(2)}
          </div>
          <div className="text-xs text-gray-500 mt-1">
            {stats.cpk >= 1.33 ? 'Capable' : stats.cpk >= 1.0 ? 'Marginal' : 'Incapable'}
          </div>
        </div>
        
        <div className="bg-white border rounded-lg p-4">
          <div className="text-sm text-gray-600 mb-1">Trend Status</div>
          <div className="flex items-center gap-2">
            {stats.trend === 'stable' ? (
              <div className="flex items-center gap-1 text-green-600">
                <div className="w-3 h-3 bg-green-600 rounded-full"></div>
                <span className="text-lg font-bold">Stable</span>
              </div>
            ) : stats.trend === 'increasing' ? (
              <div className="flex items-center gap-1 text-orange-600">
                <TrendingUp className="w-5 h-5" />
                <span className="text-lg font-bold">Rising</span>
              </div>
            ) : (
              <div className="flex items-center gap-1 text-blue-600">
                <TrendingDown className="w-5 h-5" />
                <span className="text-lg font-bold">Falling</span>
              </div>
            )}
          </div>
        </div>
      </div>
      
      {/* Control Chart */}
      <div className="bg-white border rounded-lg p-6">
        <h4 className="text-lg font-semibold mb-4">Statistical Process Control Chart</h4>
        <div className="text-sm text-gray-600 mb-4">
          <div className="flex gap-6">
            <div className="flex items-center gap-2">
              <div className="w-3 h-0.5 bg-blue-600"></div>
              <span>Actual Values</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-0.5 bg-green-600"></div>
              <span>Mean (x̄)</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-0.5 bg-red-600 border-dashed"></div>
              <span>UCL/LCL (±3σ)</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-0.5 bg-orange-600 border-dashed"></div>
              <span>USL/LSL (Spec Limits)</span>
            </div>
          </div>
        </div>
        <ResponsiveContainer width="100%" height={400}>
          <LineChart data={controlChartData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="index" label={{ value: 'Sample Number', position: 'insideBottom', offset: -5 }} />
            <YAxis label={{ value: selectedParameter, angle: -90, position: 'insideLeft' }} />
            <Tooltip />
            <Legend />
            <Line type="monotone" dataKey="usl" stroke="#f97316" strokeDasharray="5 5" name="USL (Upper Spec)" dot={false} />
            <Line type="monotone" dataKey="ucl" stroke="#dc2626" strokeDasharray="3 3" name="UCL (+3σ)" dot={false} />
            <Line type="monotone" dataKey="mean" stroke="#16a34a" strokeWidth={2} name="Mean" dot={false} />
            <Line type="monotone" dataKey="lcl" stroke="#dc2626" strokeDasharray="3 3" name="LCL (-3σ)" dot={false} />
            <Line type="monotone" dataKey="lsl" stroke="#f97316" strokeDasharray="5 5" name="LSL (Lower Spec)" dot={false} />
            <Line type="monotone" dataKey="value" stroke="#2563eb" strokeWidth={2} name="Actual" />
          </LineChart>
        </ResponsiveContainer>
      </div>
      
      {/* Analysis & Recommendations */}
      <div className="grid grid-cols-2 gap-6">
        <div className="bg-white border rounded-lg p-6">
          <h4 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-blue-600" />
            Process Capability Analysis
          </h4>
          <div className="space-y-3">
            <div>
              <div className="text-sm font-medium text-gray-700">Cpk Interpretation:</div>
              <div className="text-sm text-gray-600 mt-1">
                {stats.cpk >= 1.33 ? (
                  <div className="text-green-700">
                    ✅ Process is capable. Less than 0.27% defects expected. Process is well-controlled within specification limits.
                  </div>
                ) : stats.cpk >= 1.0 ? (
                  <div className="text-yellow-700">
                    ⚠️ Process is marginally capable. 2.7% defects possible. Consider process improvement to increase capability.
                  </div>
                ) : (
                  <div className="text-red-700">
                    ❌ Process is incapable. Significant defects expected. Immediate corrective action required.
                  </div>
                )}
              </div>
            </div>
            <div className="pt-3 border-t">
              <div className="text-sm font-medium text-gray-700 mb-2">Six Sigma Level:</div>
              <div className="flex items-center gap-2">
                <div className="flex-1 bg-gray-200 rounded-full h-3">
                  <div 
                    className={`h-3 rounded-full ${stats.cpk >= 1.33 ? 'bg-green-600' : stats.cpk >= 1.0 ? 'bg-yellow-600' : 'bg-red-600'}`}
                    style={{ width: `${Math.min(100, stats.cpk * 50)}%` }}
                  ></div>
                </div>
                <span className="text-sm font-medium">{(stats.cpk * 3).toFixed(1)}σ</span>
              </div>
            </div>
          </div>
        </div>
        
        <div className="bg-white border rounded-lg p-6">
          <h4 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-orange-600" />
            Recommendations
          </h4>
          <div className="space-y-2 text-sm">
            {stats.cpk < 1.0 && (
              <div className="flex gap-2 text-red-700">
                <span>•</span>
                <span>Immediate investigation required - process out of control</span>
              </div>
            )}
            {stats.cpk >= 1.0 && stats.cpk < 1.33 && (
              <div className="flex gap-2 text-yellow-700">
                <span>•</span>
                <span>Process improvement recommended - implement tighter controls</span>
              </div>
            )}
            {stats.stdDev > stats.mean * 0.1 && (
              <div className="flex gap-2 text-orange-700">
                <span>•</span>
                <span>High variability detected - review process consistency</span>
              </div>
            )}
            {stats.trend !== 'stable' && (
              <div className="flex gap-2 text-blue-700">
                <span>•</span>
                <span>Trending {stats.trend} - monitor closely for potential drift</span>
              </div>
            )}
            <div className="flex gap-2 text-green-700 pt-2 border-t">
              <span>•</span>
              <span>Continue routine monitoring and periodic capability studies</span>
            </div>
            <div className="flex gap-2 text-gray-700">
              <span>•</span>
              <span>Document findings and update control strategy if needed</span>
            </div>
          </div>
        </div>
      </div>
      
      {/* Compliance Note */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <div className="flex gap-3">
          <BookOpen className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
          <div className="text-sm text-blue-900">
            <strong>EU GMP Annex 1:2022 §5.23:</strong> Continuous monitoring and trending of environmental 
            data should be performed. Statistical process control techniques should be employed where appropriate 
            to ensure process capability and detect adverse trends.
          </div>
        </div>
      </div>
    </div>
  );
};

// ==================== VALIDATION REPORTS DASHBOARD ====================
const ValidationReportsDashboard: React.FC<{ 
  capas: any[];
  changeControls: any[];
  validationItems: any[];
}> = ({ capas, changeControls, validationItems }) => {
  const [reportType, setReportType] = useState('summary');
  
  // Calculate report data
  const capaStats = {
    total: capas.length,
    open: capas.filter(c => c.status === 'Open').length,
    inProgress: capas.filter(c => c.status === 'In Progress').length,
    closed: capas.filter(c => c.status === 'Closed').length,
    corrective: capas.filter(c => c.type === 'Corrective').length,
    preventive: capas.filter(c => c.type === 'Preventive').length,
  };
  
  const changeStats = {
    total: changeControls.length,
    draft: changeControls.filter(c => c.status === 'Draft').length,
    underReview: changeControls.filter(c => c.status === 'Under Review').length,
    approved: changeControls.filter(c => c.status === 'Approved').length,
    implemented: changeControls.filter(c => c.status === 'Implemented').length,
  };
  
  const validationStats = {
    overall: validationItems.reduce((sum, item) => sum + item.percentage, 0) / validationItems.length,
    items: validationItems
  };
  
  const handleExportReport = () => {
    const reportData = {
      generatedDate: new Date().toISOString(),
      reportType,
      validationStatus: validationStats,
      capaMetrics: capaStats,
      changeControlMetrics: changeStats
    };
    const blob = new Blob([JSON.stringify(reportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Validation_Report_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
  };
  
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="text-xl font-bold text-gray-900 flex items-center gap-2">
          <FileText className="w-6 h-6 text-blue-600" />
          Validation Reports
        </h3>
        <div className="flex gap-2">
          <select
            value={reportType}
            onChange={(e) => setReportType(e.target.value)}
            className="px-4 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="summary">Executive Summary</option>
            <option value="detailed">Detailed Analysis</option>
            <option value="capa">CAPA Report</option>
            <option value="change">Change Control Report</option>
            <option value="compliance">Compliance Report</option>
          </select>
          <button
            onClick={handleExportReport}
            className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 flex items-center gap-2"
          >
            <Download className="w-4 h-4" />
            Export Report
          </button>
        </div>
      </div>
      
      {/* Summary Cards */}
      <div className="grid grid-cols-3 gap-6">
        <div className="bg-gradient-to-br from-green-50 to-green-100 border border-green-200 rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <h4 className="text-lg font-semibold text-green-900">Overall Validation</h4>
            <CheckCircle2 className="w-8 h-8 text-green-600" />
          </div>
          <div className="text-4xl font-bold text-green-700 mb-2">{validationStats.overall.toFixed(1)}%</div>
          <div className="text-sm text-green-700">Validation Completion</div>
          <div className="mt-4 flex items-center gap-2">
            <div className="flex-1 bg-green-200 rounded-full h-2">
              <div className="bg-green-600 h-2 rounded-full" style={{ width: `${validationStats.overall}%` }}></div>
            </div>
          </div>
        </div>
        
        <div className="bg-gradient-to-br from-blue-50 to-blue-100 border border-blue-200 rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <h4 className="text-lg font-semibold text-blue-900">CAPA Performance</h4>
            <Target className="w-8 h-8 text-blue-600" />
          </div>
          <div className="text-4xl font-bold text-blue-700 mb-2">{capaStats.closed}</div>
          <div className="text-sm text-blue-700">of {capaStats.total} CAPAs Closed</div>
          <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
            <div className="bg-red-100 px-2 py-1 rounded text-red-700">Open: {capaStats.open}</div>
            <div className="bg-blue-100 px-2 py-1 rounded text-blue-700">Progress: {capaStats.inProgress}</div>
          </div>
        </div>
        
        <div className="bg-gradient-to-br from-purple-50 to-purple-100 border border-purple-200 rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <h4 className="text-lg font-semibold text-purple-900">Change Controls</h4>
            <GitBranch className="w-8 h-8 text-purple-600" />
          </div>
          <div className="text-4xl font-bold text-purple-700 mb-2">{changeStats.implemented}</div>
          <div className="text-sm text-purple-700">of {changeStats.total} Implemented</div>
          <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
            <div className="bg-blue-100 px-2 py-1 rounded text-blue-700">Review: {changeStats.underReview}</div>
            <div className="bg-green-100 px-2 py-1 rounded text-green-700">Approved: {changeStats.approved}</div>
          </div>
        </div>
      </div>
      
      {/* Detailed Report Content */}
      {reportType === 'summary' && (
        <div className="grid grid-cols-2 gap-6">
          <div className="bg-white border rounded-lg p-6">
            <h4 className="text-lg font-semibold mb-4">Validation Status by Area</h4>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={validationStats.items}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" angle={-45} textAnchor="end" height={100} />
                <YAxis domain={[0, 100]} />
                <Tooltip />
                <Bar dataKey="percentage" fill="#3b82f6" />
              </BarChart>
            </ResponsiveContainer>
          </div>
          
          <div className="bg-white border rounded-lg p-6">
            <h4 className="text-lg font-semibold mb-4">CAPA Distribution</h4>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={[
                    { name: 'Open', value: capaStats.open, fill: '#ef4444' },
                    { name: 'In Progress', value: capaStats.inProgress, fill: '#3b82f6' },
                    { name: 'Closed', value: capaStats.closed, fill: '#22c55e' }
                  ]}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={(entry) => `${entry.name}: ${entry.value}`}
                  outerRadius={100}
                  dataKey="value"
                />
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
      
      {reportType === 'detailed' && (
        <div className="bg-white border rounded-lg p-6">
          <h4 className="text-lg font-semibold mb-4">Detailed Validation Analysis</h4>
          <div className="space-y-6">
            {validationStats.items.map((item, idx) => (
              <div key={idx} className="border-b pb-4 last:border-b-0">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-medium text-gray-900">{item.name}</span>
                  <span className={`font-bold ${item.percentage >= 90 ? 'text-green-600' : item.percentage >= 75 ? 'text-yellow-600' : 'text-red-600'}`}>
                    {item.percentage}%
                  </span>
                </div>
                <div className="flex-1 bg-gray-200 rounded-full h-3 mb-2">
                  <div 
                    className={`h-3 rounded-full ${item.percentage >= 90 ? 'bg-green-600' : item.percentage >= 75 ? 'bg-yellow-600' : 'bg-red-600'}`}
                    style={{ width: `${item.percentage}%` }}
                  ></div>
                </div>
                <div className="text-sm text-gray-600">
                  Status: {item.percentage >= 90 ? 'Excellent' : item.percentage >= 75 ? 'Good' : 'Needs Improvement'}
                  {item.percentage < 90 && ' - Action required to achieve target'}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      
      {reportType === 'compliance' && (
        <div className="bg-white border rounded-lg p-6">
          <h4 className="text-lg font-semibold mb-4">Regulatory Compliance Status</h4>
          <div className="space-y-4">
            <div className="border rounded p-4 bg-green-50">
              <div className="flex items-center gap-2 mb-2">
                <CheckCircle2 className="w-5 h-5 text-green-600" />
                <span className="font-semibold text-green-900">EU GMP Annex 1:2022</span>
              </div>
              <div className="text-sm text-green-800 ml-7">
                <div>§4.18: Personnel Qualification - Compliant ✓</div>
                <div>§5.3: Equipment Qualification - Compliant ✓</div>
                <div>§8.7: CAPA System - Implemented ✓</div>
                <div>§9.2: Change Control - Documented ✓</div>
              </div>
            </div>
            
            <div className="border rounded p-4 bg-blue-50">
              <div className="flex items-center gap-2 mb-2">
                <CheckCircle2 className="w-5 h-5 text-blue-600" />
                <span className="font-semibold text-blue-900">ISO 14644 Standards</span>
              </div>
              <div className="text-sm text-blue-800 ml-7">
                <div>ISO 14644-1: Classification - Compliant ✓</div>
                <div>ISO 14644-2: Monitoring - Active ✓</div>
                <div>ISO 14644-3: Test Methods - Validated ✓</div>
              </div>
            </div>
            
            <div className="border rounded p-4 bg-purple-50">
              <div className="flex items-center gap-2 mb-2">
                <CheckCircle2 className="w-5 h-5 text-purple-600" />
                <span className="font-semibold text-purple-900">FDA Guidance</span>
              </div>
              <div className="text-sm text-purple-800 ml-7">
                <div>21 CFR 211.180(e): CAPA - Compliant ✓</div>
                <div>Aseptic Processing Guidance - Implemented ✓</div>
                <div>Process Validation Guidance - Active ✓</div>
              </div>
            </div>
          </div>
        </div>
      )}
      
      {/* Report Footer */}
      <div className="bg-gray-50 border rounded-lg p-4 text-sm text-gray-600">
        <div className="flex items-center justify-between">
          <div>
            <strong>Report Generated:</strong> {new Date().toLocaleString()}
          </div>
          <div>
            <strong>Next Review:</strong> {new Date(Date.now() + 30*24*60*60*1000).toLocaleDateString()}
          </div>
        </div>
      </div>
    </div>
  );
};

// ==================== SPC CHART COMPONENT ====================
const SPCChartDashboard: React.FC<{ hvacData: any[] }> = ({ hvacData }) => {
  const [parameter, setParameter] = useState('DP');
  const [chartType, setChartType] = useState('xbar');
  
  // Process data for SPC charts
  const processData = hvacData.slice(0, 25).map((d, i) => {
    const value = parameter === 'DP' ? d.DP_Actual_Pa :
                  parameter === 'Temp' ? d.Temp_Actual_C :
                  parameter === 'RH' ? d.RH_Actual_percent : d.ACH_Actual;
    return { sample: i + 1, value };
  });
  
  const values = processData.map(d => d.value);
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const stdDev = Math.sqrt(values.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / values.length);
  
  // Calculate control limits
  const ucl = mean + 3 * stdDev;
  const lcl = Math.max(0, mean - 3 * stdDev);
  const uwl = mean + 2 * stdDev; // Upper Warning Limit
  const lwl = Math.max(0, mean - 2 * stdDev); // Lower Warning Limit
  
  // Calculate moving range for R chart
  const movingRanges = processData.slice(1).map((d, i) => ({
    sample: d.sample,
    range: Math.abs(d.value - processData[i].value)
  }));
  const avgRange = movingRanges.reduce((sum, mr) => sum + mr.range, 0) / movingRanges.length;
  const rUCL = avgRange * 3.267; // D4 constant for n=2
  
  // Prepare chart data
  const xBarData = processData.map(d => ({
    ...d,
    mean,
    ucl,
    lcl,
    uwl,
    lwl
  }));
  
  const rData = movingRanges.map(mr => ({
    ...mr,
    avgRange,
    rUCL
  }));
  
  // Check for out-of-control conditions
  const outOfControl = processData.filter(d => d.value > ucl || d.value < lcl);
  const warnings = processData.filter(d => (d.value > uwl && d.value <= ucl) || (d.value < lwl && d.value >= lcl));
  
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="text-xl font-bold text-gray-900 flex items-center gap-2">
          <BarChart3 className="w-6 h-6 text-blue-600" />
          Statistical Process Control Charts
        </h3>
        <div className="flex gap-2">
          <select
            value={parameter}
            onChange={(e) => setParameter(e.target.value)}
            className="px-4 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="DP">Differential Pressure</option>
            <option value="Temp">Temperature</option>
            <option value="RH">Relative Humidity</option>
            <option value="ACH">Air Changes/Hour</option>
          </select>
          <select
            value={chartType}
            onChange={(e) => setChartType(e.target.value)}
            className="px-4 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="xbar">X-Bar Chart (Individuals)</option>
            <option value="range">Moving Range Chart</option>
            <option value="both">Both Charts</option>
          </select>
        </div>
      </div>
      
      {/* Control Status Summary */}
      <div className="grid grid-cols-4 gap-4">
        <div className={`border rounded-lg p-4 ${outOfControl.length === 0 ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'}`}>
          <div className="text-sm text-gray-600 mb-1">Control Status</div>
          <div className={`text-2xl font-bold ${outOfControl.length === 0 ? 'text-green-600' : 'text-red-600'}`}>
            {outOfControl.length === 0 ? 'In Control' : 'Out of Control'}
          </div>
          <div className="text-xs mt-1">{outOfControl.length} points beyond limits</div>
        </div>
        
        <div className="border rounded-lg p-4">
          <div className="text-sm text-gray-600 mb-1">Process Mean</div>
          <div className="text-2xl font-bold text-blue-600">{mean.toFixed(3)}</div>
          <div className="text-xs text-gray-500 mt-1">Center Line (x̄)</div>
        </div>
        
        <div className="border rounded-lg p-4">
          <div className="text-sm text-gray-600 mb-1">Standard Deviation</div>
          <div className="text-2xl font-bold text-purple-600">{stdDev.toFixed(3)}</div>
          <div className="text-xs text-gray-500 mt-1">Process Spread (σ)</div>
        </div>
        
        <div className={`border rounded-lg p-4 ${warnings.length === 0 ? 'bg-green-50' : 'bg-yellow-50'}`}>
          <div className="text-sm text-gray-600 mb-1">Warnings</div>
          <div className={`text-2xl font-bold ${warnings.length === 0 ? 'text-green-600' : 'text-yellow-600'}`}>
            {warnings.length}
          </div>
          <div className="text-xs text-gray-500 mt-1">Points in warning zone</div>
        </div>
      </div>
      
      {/* X-Bar Chart */}
      {(chartType === 'xbar' || chartType === 'both') && (
        <div className="bg-white border rounded-lg p-6">
          <h4 className="text-lg font-semibold mb-4">X-Bar Chart (Individuals Chart)</h4>
          <div className="text-sm text-gray-600 mb-4">
            <div className="flex gap-4">
              <span>UCL: {ucl.toFixed(2)}</span>
              <span>Mean: {mean.toFixed(2)}</span>
              <span>LCL: {lcl.toFixed(2)}</span>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={400}>
            <LineChart data={xBarData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="sample" label={{ value: 'Sample Number', position: 'insideBottom', offset: -5 }} />
              <YAxis label={{ value: parameter, angle: -90, position: 'insideLeft' }} />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="ucl" stroke="#dc2626" strokeDasharray="5 5" name="UCL (+3σ)" dot={false} />
              <Line type="monotone" dataKey="uwl" stroke="#f97316" strokeDasharray="3 3" name="UWL (+2σ)" dot={false} />
              <Line type="monotone" dataKey="mean" stroke="#16a34a" strokeWidth={2} name="Mean (x̄)" dot={false} />
              <Line type="monotone" dataKey="lwl" stroke="#f97316" strokeDasharray="3 3" name="LWL (-2σ)" dot={false} />
              <Line type="monotone" dataKey="lcl" stroke="#dc2626" strokeDasharray="5 5" name="LCL (-3σ)" dot={false} />
              <Line 
                type="monotone" 
                dataKey="value" 
                stroke="#2563eb" 
                strokeWidth={2} 
                name="Individual Values"
                dot={(props) => {
                  const isOutOfControl = props.payload.value > ucl || props.payload.value < lcl;
                  const isWarning = (props.payload.value > uwl && props.payload.value <= ucl) || 
                                   (props.payload.value < lwl && props.payload.value >= lcl);
                  return (
                    <circle
                      cx={props.cx}
                      cy={props.cy}
                      r={isOutOfControl ? 6 : isWarning ? 5 : 4}
                      fill={isOutOfControl ? '#dc2626' : isWarning ? '#f97316' : '#2563eb'}
                      stroke="white"
                      strokeWidth={2}
                    />
                  );
                }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
      
      {/* Moving Range Chart */}
      {(chartType === 'range' || chartType === 'both') && (
        <div className="bg-white border rounded-lg p-6">
          <h4 className="text-lg font-semibold mb-4">Moving Range Chart</h4>
          <div className="text-sm text-gray-600 mb-4">
            <div className="flex gap-4">
              <span>UCL: {rUCL.toFixed(2)}</span>
              <span>Average Range: {avgRange.toFixed(2)}</span>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={rData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="sample" label={{ value: 'Sample Number', position: 'insideBottom', offset: -5 }} />
              <YAxis label={{ value: 'Moving Range', angle: -90, position: 'insideLeft' }} />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="rUCL" stroke="#dc2626" strokeDasharray="5 5" name="UCL" dot={false} />
              <Line type="monotone" dataKey="avgRange" stroke="#16a34a" strokeWidth={2} name="Average Range" dot={false} />
              <Line type="monotone" dataKey="range" stroke="#2563eb" strokeWidth={2} name="Range" />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
      
      {/* Western Electric Rules Check */}
      <div className="bg-white border rounded-lg p-6">
        <h4 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <AlertCircle className="w-5 h-5 text-blue-600" />
          Western Electric Rules Analysis
        </h4>
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div className="border rounded p-3">
            <div className="font-medium mb-2">Rule 1: Beyond Control Limits</div>
            <div className={outOfControl.length > 0 ? 'text-red-600' : 'text-green-600'}>
              {outOfControl.length > 0 ? `⚠️ ${outOfControl.length} point(s) beyond ±3σ` : '✓ No points beyond limits'}
            </div>
          </div>
          
          <div className="border rounded p-3">
            <div className="font-medium mb-2">Rule 2: Warning Zone</div>
            <div className={warnings.length > 2 ? 'text-yellow-600' : 'text-green-600'}>
              {warnings.length > 2 ? `⚠️ ${warnings.length} point(s) in warning zone` : '✓ Acceptable variation'}
            </div>
          </div>
          
          <div className="border rounded p-3">
            <div className="font-medium mb-2">Process Stability</div>
            <div className="text-green-600">✓ No obvious trends detected</div>
          </div>
          
          <div className="border rounded p-3">
            <div className="font-medium mb-2">Recommendation</div>
            <div className={outOfControl.length > 0 ? 'text-red-600' : 'text-green-600'}>
              {outOfControl.length > 0 ? 'Investigate root cause immediately' : 'Continue routine monitoring'}
            </div>
          </div>
        </div>
      </div>
      
      {/* Compliance Reference */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <div className="flex gap-3">
          <BookOpen className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
          <div className="text-sm text-blue-900">
            <strong>ICH Q9:</strong> Statistical process control charts should be used to monitor process 
            performance and detect special cause variation. Out-of-control signals require investigation 
            and corrective action per CAPA procedures.
          </div>
        </div>
      </div>
    </div>
  );
};

// ==================== VALIDATION OF CONTROLS DASHBOARD ====================

// ==================== QUALIFICATION & VALIDATION DASHBOARD COMPONENT ====================
const QualificationValidationDashboard: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
  // State management
  const [activeTab, setActiveTab] = useState<string>('overview');
  const [loading, setLoading] = useState<boolean>(true);
  const [equipment, setEquipment] = useState<Equipment[]>([]);
  const [trendData, setTrendData] = useState<TrendDataPoint[]>([]);
  const [scheduleData, setScheduleData] = useState<ScheduleItem[]>([]);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [showNotifications, setShowNotifications] = useState<boolean>(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [selectedEquipment, setSelectedEquipment] = useState<Equipment | null>(null);
  const [showModal, setShowModal] = useState<boolean>(false);
  const [modalType, setModalType] = useState<string>('');
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [confirmAction, setConfirmAction] = useState<() => void>(() => () => {});
  const [confirmTitle, setConfirmTitle] = useState('');
  const [confirmMessage, setConfirmMessage] = useState('');
  
  // Trending controls state
  const [trendPeriod, setTrendPeriod] = useState<'6m' | '12m' | '24m' | 'custom'>('12m');
  const [trendStartDate, setTrendStartDate] = useState<string>('');
  const [trendEndDate, setTrendEndDate] = useState<string>('');
  
  // Schedule controls
  const [schedulePeriod, setSchedulePeriod] = useState<number>(3);
  
  // Form states
  const [newEquipmentForm, setNewEquipmentForm] = useState<Partial<Equipment>>({});
  const [maintenanceForm, setMaintenanceForm] = useState<Partial<MaintenanceSchedule>>({});
  const [orderForm, setOrderForm] = useState<Partial<OrderForm>>({});
  const [calibrationForm, setCalibrationForm] = useState<Partial<CalibrationRecord>>({});
  
  const [filters, setFilters] = useState({
    department: 'All',
    status: 'All',
    risk: 'All',
    lifecycle: 'All',
    equipment: 'All'
  });

  // Alert state
  const [alert, setAlert] = useState<{ type: 'success' | 'warning' | 'error', message: string } | null>(null);

  // Load data on mount
  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      await new Promise(resolve => setTimeout(resolve, 500));
      const { equipment: mockEquipment, trendData: mockTrendData } = generateComprehensiveMockData();
      const mockScheduleData = generateScheduleData();
      setEquipment(mockEquipment);
      setTrendData(mockTrendData);
      setScheduleData(mockScheduleData);
      
      // Generate notifications
      const newNotifications: NotificationItem[] = [];
      
      mockEquipment.forEach(eq => {
        if (eq.overdue_flag) {
          newNotifications.push({
            id: `notif-${eq.equipment_id}`,
            type: 'error',
            title: 'Overdue Requalification',
            message: `${eq.equipment_id} is ${Math.abs(eq.days_to_due)} days overdue`,
            timestamp: new Date(),
            read: false,
            actionRequired: true
          });
        }
        
        eq.consumables?.forEach(con => {
          const daysToExpiry = calculateDaysToExpiry(con.expiry_date);
          if (daysToExpiry <= 30) {
            newNotifications.push({
              id: `notif-con-${con.consumable_id}`,
              type: 'warning',
              title: 'Consumable Expiring',
              message: `${con.consumable_name} (Lot: ${con.lot_number}) expires in ${daysToExpiry} days`,
              timestamp: new Date(),
              read: false,
              actionRequired: true
            });
          }
        });
        
        eq.spare_parts?.forEach(sp => {
          if (sp.quantity_available <= sp.minimum_stock) {
            newNotifications.push({
              id: `notif-sp-${sp.part_id}`,
              type: 'warning',
              title: 'Low Spare Parts',
              message: `${sp.part_name} stock is below minimum (${sp.quantity_available}/${sp.minimum_stock})`,
              timestamp: new Date(),
              read: false,
              actionRequired: true
            });
          }
        });
      });
      
      setNotifications(newNotifications);
      setLoading(false);
    };
    
    loadData();
  }, []);

  // Filter equipment
  const filteredEquipment = useMemo(() => {
    let filtered = [...equipment];
    
    if (filters.department !== 'All') {
      filtered = filtered.filter(e => e.department === filters.department);
    }
    if (filters.status !== 'All') {
      filtered = filtered.filter(e => e.current_status === filters.status);
    }
    if (filters.risk !== 'All') {
      filtered = filtered.filter(e => e.risk_level === filters.risk);
    }
    if (filters.lifecycle !== 'All') {
      filtered = filtered.filter(e => e.lifecycle_stage === filters.lifecycle);
    }
    if (filters.equipment !== 'All') {
      filtered = filtered.filter(e => e.equipment_id === filters.equipment);
    }
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(e => 
        e.equipment_id.toLowerCase().includes(term) ||
        e.equipment_type.toLowerCase().includes(term) ||
        e.manufacturer.toLowerCase().includes(term) ||
        e.model.toLowerCase().includes(term)
      );
    }
    
    return filtered;
  }, [equipment, filters, searchTerm]);

  // Calculate KPIs
  const kpis = useMemo(() => {
    const total = filteredEquipment.length;
    if (total === 0) return null;

    const qualified = filteredEquipment.filter(e => e.current_status === 'Qualified').length;
    const overdue = filteredEquipment.filter(e => e.overdue_flag).length;
    const avgPerformance = filteredEquipment.reduce((acc, e) => acc + (e.performance_score || 0), 0) / total;
    const avgUptime = filteredEquipment.reduce((acc, e) => acc + (e.uptime_percentage || 0), 0) / total;

    return {
      total,
      qualified,
      overdue,
      inProgress: filteredEquipment.filter(e => e.current_status === 'In Progress').length,
      avgPerformance: Math.round(avgPerformance),
      avgUptime: Math.round(avgUptime),
      dueInNext30Days: filteredEquipment.filter(e => e.days_to_due > 0 && e.days_to_due <= 30).length
    };
  }, [filteredEquipment]);

  const showAlert = (type: 'success' | 'warning' | 'error', message: string) => {
    setAlert({ type, message });
  };

  // Button Handlers
  const handleExportData = () => {
    const dataStr = JSON.stringify({ equipment: filteredEquipment, trendData }, null, 2);
    const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
    const exportFileDefaultName = `QV_Dashboard_Export_${new Date().toISOString().split('T')[0]}.json`;
    const linkElement = document.createElement('a');
    linkElement.setAttribute('href', dataUri);
    linkElement.setAttribute('download', exportFileDefaultName);
    linkElement.click();
    showAlert('success', 'Data exported successfully!');
  };

  const handlePrintReport = () => {
    window.print();
    showAlert('success', 'Print dialog opened');
  };

  const handleAddNewEquipment = () => {
    setNewEquipmentForm({
      equipment_type: 'Analytical Instrument',
      department: 'QC',
      current_status: 'Pending',
      risk_level: 'Medium',
      lifecycle_stage: 'New',
      qualification_stages: ['DQ', 'IQ', 'OQ', 'PQ']
    });
    setModalType('addEquipment');
    setShowModal(true);
  };

  const handleDeleteEquipment = (eq: Equipment) => {
    setConfirmTitle('Delete Equipment');
    setConfirmMessage(`Are you sure you want to delete ${eq.equipment_id}? This action cannot be undone.`);
    setConfirmAction(() => () => {
      setEquipment(prev => prev.filter(e => e.equipment_id !== eq.equipment_id));
      showAlert('success', `${eq.equipment_id} deleted successfully`);
      setShowConfirmDialog(false);
    });
    setShowConfirmDialog(true);
  };

  const handleScheduleMaintenance = (eq: Equipment) => {
    setSelectedEquipment(eq);
    setMaintenanceForm({
      equipment_id: eq.equipment_id,
      maintenance_type: 'Preventive',
      frequency: 'Quarterly',
      status: 'Scheduled',
      assigned_to: 'Maintenance Team',
      scheduled_date: new Date().toISOString().split('T')[0],
      description: ''
    });
    setModalType('scheduleMaintenance');
    setShowModal(true);
  };

  const handleOrderSpareParts = (part: SparePart, eq: Equipment) => {
    setSelectedEquipment(eq);
    setOrderForm({
      order_type: 'Spare Part',
      equipment_id: eq.equipment_id,
      item_id: part.part_id,
      item_name: part.part_name,
      quantity: part.minimum_stock * 2,
      supplier: part.supplier,
      urgency: part.quantity_available <= part.minimum_stock ? 'Urgent' : 'Normal',
      requested_by: 'System User',
      request_date: new Date().toISOString().split('T')[0],
      expected_delivery: new Date(Date.now() + part.lead_time_days * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      cost_estimate: (part.unit_cost || 0) * part.minimum_stock * 2,
      status: 'Draft'
    });
    setModalType('orderSpareParts');
    setShowModal(true);
  };

  const handleReorderConsumable = (consumable: Consumable, eq: Equipment) => {
    setSelectedEquipment(eq);
    const daysToExpiry = calculateDaysToExpiry(consumable.expiry_date);
    setOrderForm({
      order_type: 'Consumable',
      equipment_id: eq.equipment_id,
      item_id: consumable.consumable_id,
      item_name: consumable.consumable_name,
      quantity: consumable.reorder_point * 2,
      supplier: consumable.supplier,
      urgency: daysToExpiry <= 30 ? 'Urgent' : 'Normal',
      requested_by: 'System User',
      request_date: new Date().toISOString().split('T')[0],
      expected_delivery: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      cost_estimate: (consumable.unit_cost || 0) * consumable.reorder_point * 2,
      status: 'Draft'
    });
    setModalType('reorderConsumable');
    setShowModal(true);
  };

  const handleViewHistory = (eq: Equipment) => {
    setSelectedEquipment(eq);
    setModalType('viewHistory');
    setShowModal(true);
  };

  const handleScheduleCalibration = (eq: Equipment) => {
    setSelectedEquipment(eq);
    setCalibrationForm({
      calibration_type: 'Routine Calibration',
      pass_fail: 'Pass',
      calibration_date: new Date().toISOString().split('T')[0],
      reference_standard: '',
      results: '',
      certificate_number: '',
      next_calibration_due: ''
    });
    setModalType('calibrate');
    setShowModal(true);
  };

  const handleMaintenanceReport = () => {
    setModalType('maintenanceReport');
    setShowModal(true);
  };

  // Quick Actions handlers
  const handleQuickAction = (action: string) => {
    switch(action) {
      case 'add':
        handleAddNewEquipment();
        break;
      case 'schedule':
        setMaintenanceForm({
          maintenance_type: 'Preventive',
          frequency: 'Quarterly',
          status: 'Scheduled',
          assigned_to: 'Maintenance Team',
          scheduled_date: new Date().toISOString().split('T')[0],
          description: '',
          equipment_id: ''
        });
        setModalType('scheduleNewMaintenance');
        setShowModal(true);
        break;
      case 'calibrate':
        showAlert('info', 'Select equipment from list to schedule calibration');
        break;
      case 'order':
        setActiveTab('inventory');
        showAlert('info', 'Navigate to Spare Parts or Consumables section to order');
        break;
      case 'report':
        handleMaintenanceReport();
        break;
      case 'audit':
        setModalType('auditTrail');
        setShowModal(true);
        break;
      default:
        break;
    }
  };

  // Submit handlers
  const handleSubmitNewEquipment = (e: React.FormEvent) => {
    e.preventDefault();
    const newEq: Equipment = {
      ...newEquipmentForm,
      equipment_id: newEquipmentForm.equipment_id || `NEW-${Date.now()}`,
      equipment_type: newEquipmentForm.equipment_type || 'Unknown',
      manufacturer: newEquipmentForm.manufacturer || 'Unknown',
      model: newEquipmentForm.model || 'Unknown',
      department: newEquipmentForm.department || 'Unknown',
      area: newEquipmentForm.area || 'Unknown',
      system_owner: newEquipmentForm.system_owner || 'Unknown',
      qualification_stages: newEquipmentForm.qualification_stages || ['DQ'],
      current_status: newEquipmentForm.current_status || 'Pending',
      initial_qual_date: newEquipmentForm.initial_qual_date || new Date().toISOString().split('T')[0],
      qual_report_ref: newEquipmentForm.qual_report_ref || 'TBD',
      qualified_by: newEquipmentForm.qualified_by || 'TBD',
      approved_by: newEquipmentForm.approved_by || 'TBD',
      risk_level: newEquipmentForm.risk_level || 'Medium',
      risk_justification: newEquipmentForm.risk_justification || 'To be determined',
      requalification_frequency: newEquipmentForm.requalification_frequency || 12,
      next_requal_due: newEquipmentForm.next_requal_due || new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      days_to_due: 365,
      overdue_flag: false,
      spare_parts: [],
      consumables: [],
      accessories: []
    } as Equipment;
    
    setEquipment(prev => [...prev, newEq]);
    showAlert('success', `Equipment ${newEq.equipment_id} added successfully!`);
    setShowModal(false);
    setNewEquipmentForm({});
  };

  const handleSubmitMaintenance = (e: React.FormEvent) => {
    e.preventDefault();
    showAlert('success', `Maintenance scheduled for ${selectedEquipment?.equipment_id || maintenanceForm.equipment_id}`);
    setShowModal(false);
    setMaintenanceForm({});
  };

  const handleSubmitOrder = (e: React.FormEvent) => {
    e.preventDefault();
    showAlert('success', `Order submitted for ${orderForm.item_name}`);
    setShowModal(false);
    setOrderForm({});
  };

  const handleSubmitCalibration = (e: React.FormEvent) => {
    e.preventDefault();
    showAlert('success', `Calibration scheduled for ${selectedEquipment?.equipment_id}`);
    setShowModal(false);
    setCalibrationForm({});
  };

  const handleUpdateTrending = () => {
    showAlert('success', `Trend data updated for ${trendPeriod === 'custom' ? 'custom range' : trendPeriod}`);
  };

  const handleExportTrending = () => {
    const dataStr = JSON.stringify(trendData, null, 2);
    const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
    const exportFileDefaultName = `Trend_Data_Export_${new Date().toISOString().split('T')[0]}.json`;
    const linkElement = document.createElement('a');
    linkElement.setAttribute('href', dataUri);
    linkElement.setAttribute('download', exportFileDefaultName);
    linkElement.click();
    showAlert('success', 'Trend data exported successfully!');
  };

  // Filter schedule data based on period
  const filteredScheduleData = useMemo(() => {
    const today = new Date();
    const endDate = new Date(today);
    endDate.setMonth(endDate.getMonth() + schedulePeriod);
    
    return scheduleData.filter(item => {
      const itemDate = new Date(item.scheduled_date);
      return itemDate >= today && itemDate <= endDate;
    });
  }, [scheduleData, schedulePeriod]);

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '400px' }}>
        <div style={{ textAlign: 'center' }}>
          <RefreshCw className="w-8 h-8 text-blue-600 animate-spin mx-auto mb-4" />
          <p style={{ fontSize: '16px', color: '#6b7280' }}>Loading Dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div style={{ padding: '24px', backgroundColor: '#f9fafb', minHeight: '100vh' }}>
      {/* Alert */}
      {alert && (
        <Alert
          type={alert.type}
          message={alert.message}
          onClose={() => setAlert(null)}
        />
      )}

      {/* Header */}
      <div style={{ backgroundColor: 'white', borderRadius: '12px', padding: '24px', marginBottom: '24px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <div>
            <h1 style={{ fontSize: '28px', fontWeight: 700, color: '#111827', marginBottom: '4px' }}>
              Qualification & Validation Dashboard
            </h1>
            <p style={{ fontSize: '14px', color: '#6b7280' }}>Comprehensive equipment qualification and validation tracking</p>
          </div>
          <div style={{ display: 'flex', gap: '12px' }}>
            <button
              onClick={() => setShowNotifications(!showNotifications)}
              style={{
                position: 'relative',
                padding: '10px',
                backgroundColor: '#f3f4f6',
                border: 'none',
                borderRadius: '8px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
              }}
            >
              <Bell size={20} />
              {notifications.filter(n => !n.read).length > 0 && (
                <span style={{
                  position: 'absolute',
                  top: '4px',
                  right: '4px',
                  backgroundColor: '#ef4444',
                  color: 'white',
                  borderRadius: '50%',
                  width: '20px',
                  height: '20px',
                  fontSize: '11px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 600
                }}>
                  {notifications.filter(n => !n.read).length}
                </span>
              )}
            </button>
            <button
              onClick={handleAddNewEquipment}
              style={{
                padding: '10px 20px',
                backgroundColor: '#6366f1',
                color: 'white',
                border: 'none',
                borderRadius: '8px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                fontWeight: 500
              }}
            >
              <Plus size={20} />
              Add Equipment
            </button>
            <button
              onClick={handleMaintenanceReport}
              style={{
                padding: '10px 20px',
                backgroundColor: '#10b981',
                color: 'white',
                border: 'none',
                borderRadius: '8px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                fontWeight: 500
              }}
            >
              <ClipboardCheck size={20} />
              Maintenance Report
            </button>
            <button
              onClick={handlePrintReport}
              style={{
                padding: '10px',
                backgroundColor: '#f3f4f6',
                border: 'none',
                borderRadius: '8px',
                cursor: 'pointer'
              }}
            >
              <Printer size={20} />
            </button>
            <button
              onClick={handleExportData}
              style={{
                padding: '10px',
                backgroundColor: '#f3f4f6',
                border: 'none',
                borderRadius: '8px',
                cursor: 'pointer'
              }}
            >
              <Download size={20} />
            </button>
          </div>
        </div>

        {/* KPI Cards */}
        {kpis && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px' }}>
            <div style={{ padding: '16px', backgroundColor: '#f0fdf4', borderRadius: '8px', border: '1px solid #bbf7d0' }}>
              <div style={{ fontSize: '24px', fontWeight: 700, color: '#166534', marginBottom: '4px' }}>{kpis.qualified}</div>
              <div style={{ fontSize: '13px', color: '#15803d' }}>Qualified Equipment</div>
            </div>
            <div style={{ padding: '16px', backgroundColor: '#dbeafe', borderRadius: '8px', border: '1px solid #93c5fd' }}>
              <div style={{ fontSize: '24px', fontWeight: 700, color: '#1e40af', marginBottom: '4px' }}>{kpis.inProgress}</div>
              <div style={{ fontSize: '13px', color: '#1e3a8a' }}>In Progress</div>
            </div>
            <div style={{ padding: '16px', backgroundColor: '#fee2e2', borderRadius: '8px', border: '1px solid #fca5a5' }}>
              <div style={{ fontSize: '24px', fontWeight: 700, color: '#991b1b', marginBottom: '4px' }}>{kpis.overdue}</div>
              <div style={{ fontSize: '13px', color: '#7f1d1d' }}>Overdue</div>
            </div>
            <div style={{ padding: '16px', backgroundColor: '#fef3c7', borderRadius: '8px', border: '1px solid #fcd34d' }}>
              <div style={{ fontSize: '24px', fontWeight: 700, color: '#92400e', marginBottom: '4px' }}>{kpis.dueInNext30Days}</div>
              <div style={{ fontSize: '13px', color: '#78350f' }}>Due in 30 Days</div>
            </div>
            <div style={{ padding: '16px', backgroundColor: '#e0e7ff', borderRadius: '8px', border: '1px solid #a5b4fc' }}>
              <div style={{ fontSize: '24px', fontWeight: 700, color: '#3730a3', marginBottom: '4px' }}>{kpis.avgPerformance}%</div>
              <div style={{ fontSize: '13px', color: '#312e81' }}>Avg Performance</div>
            </div>
            <div style={{ padding: '16px', backgroundColor: '#f3e8ff', borderRadius: '8px', border: '1px solid #d8b4fe' }}>
              <div style={{ fontSize: '24px', fontWeight: 700, color: '#6b21a8', marginBottom: '4px' }}>{kpis.avgUptime}%</div>
              <div style={{ fontSize: '13px', color: '#581c87' }}>Avg Uptime</div>
            </div>
          </div>
        )}
      </div>

      {/* Notifications Panel */}
      {showNotifications && (
        <div style={{
          position: 'fixed',
          top: '20px',
          right: '20px',
          width: '400px',
          maxHeight: '500px',
          backgroundColor: 'white',
          borderRadius: '12px',
          boxShadow: '0 10px 25px rgba(0,0,0,0.2)',
          zIndex: 1000,
          overflow: 'hidden'
        }}>
          <div style={{ padding: '16px', borderBottom: '1px solid #e5e7eb', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ fontSize: '16px', fontWeight: 600 }}>Notifications ({notifications.length})</h3>
            <button onClick={() => setShowNotifications(false)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
              <X size={20} />
            </button>
          </div>
          <div style={{ maxHeight: '400px', overflowY: 'auto', padding: '8px' }}>
            {notifications.map(notif => {
              const typeColors = {
                error: '#fee2e2',
                warning: '#fed7aa',
                info: '#dbeafe',
                success: '#d1fae5'
              };
              return (
                <div key={notif.id} style={{
                  padding: '12px',
                  marginBottom: '8px',
                  backgroundColor: typeColors[notif.type],
                  borderRadius: '8px',
                  fontSize: '13px'
                }}>
                  <div style={{ fontWeight: 600, marginBottom: '4px' }}>{notif.title}</div>
                  <div style={{ color: '#6b7280' }}>{notif.message}</div>
                  {notif.actionRequired && (
                    <div style={{ marginTop: '8px', fontSize: '11px', fontWeight: 600, color: '#ef4444' }}>
                      ⚠ Action Required
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tabs */}
      <div style={{ backgroundColor: 'white', borderRadius: '12px', padding: '16px', marginBottom: '24px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
        <div style={{ display: 'flex', gap: '8px', borderBottom: '2px solid #e5e7eb', overflowX: 'auto' }}>
          {['overview', 'equipment', 'maintenance', 'inventory', 'trending', 'schedule', 'reports'].map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              style={{
                padding: '12px 20px',
                backgroundColor: 'transparent',
                border: 'none',
                borderBottom: activeTab === tab ? '3px solid #6366f1' : '3px solid transparent',
                color: activeTab === tab ? '#6366f1' : '#6b7280',
                fontWeight: activeTab === tab ? 600 : 400,
                cursor: 'pointer',
                fontSize: '14px',
                textTransform: 'capitalize'
              }}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* Overview Tab - ENHANCED */}
      {activeTab === 'overview' && kpis && (
        <div>
          {/* Enhanced KPI Cards Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px', marginBottom: '24px' }}>
            {/* Total Equipment */}
            <div style={{ backgroundColor: 'white', borderRadius: '12px', padding: '20px', boxShadow: '0 2px 4px rgba(0,0,0,0.1)', border: '1px solid #e5e7eb' }}>
              <div style={{ fontSize: '36px', fontWeight: 700, color: '#111827', marginBottom: '8px' }}>{kpis.total}</div>
              <div style={{ fontSize: '14px', color: '#6b7280', marginBottom: '8px' }}>Total Equipment</div>
              <div style={{ fontSize: '12px', color: '#10b981', fontWeight: 600 }}>✓ 100% tracked</div>
            </div>

            {/* Qualified */}
            <div style={{ backgroundColor: 'white', borderRadius: '12px', padding: '20px', boxShadow: '0 2px 4px rgba(0,0,0,0.1)', border: '1px solid #10b981' }}>
              <div style={{ fontSize: '36px', fontWeight: 700, color: '#059669', marginBottom: '8px' }}>{kpis.qualified}</div>
              <div style={{ fontSize: '14px', color: '#6b7280', marginBottom: '8px' }}>Qualified ({kpis.qualifiedPercent}%)</div>
              <div style={{ fontSize: '12px', color: '#10b981', fontWeight: 600 }}>✓ Compliant</div>
            </div>

            {/* Overdue */}
            <div style={{ backgroundColor: 'white', borderRadius: '12px', padding: '20px', boxShadow: '0 2px 4px rgba(0,0,0,0.1)', border: '1px solid #ef4444' }}>
              <div style={{ fontSize: '36px', fontWeight: 700, color: '#dc2626', marginBottom: '8px' }}>{kpis.overdue}</div>
              <div style={{ fontSize: '14px', color: '#6b7280', marginBottom: '8px' }}>Overdue</div>
              <div style={{ fontSize: '12px', color: '#ef4444', fontWeight: 600 }}>⚠ Action required</div>
            </div>

            {/* Maintenance Due */}
            <div style={{ backgroundColor: 'white', borderRadius: '12px', padding: '20px', boxShadow: '0 2px 4px rgba(0,0,0,0.1)', border: '1px solid #f59e0b' }}>
              <div style={{ fontSize: '36px', fontWeight: 700, color: '#d97706', marginBottom: '8px' }}>{kpis.maintenanceDue}</div>
              <div style={{ fontSize: '14px', color: '#6b7280', marginBottom: '8px' }}>Maintenance Due</div>
              <div style={{ fontSize: '12px', color: '#f59e0b', fontWeight: 600 }}>🔔 Schedule now</div>
            </div>

            {/* Avg Performance */}
            <div style={{ backgroundColor: 'white', borderRadius: '12px', padding: '20px', boxShadow: '0 2px 4px rgba(0,0,0,0.1)', border: '1px solid #6366f1' }}>
              <div style={{ fontSize: '36px', fontWeight: 700, color: '#4f46e5', marginBottom: '8px' }}>{kpis.avgPerformance}%</div>
              <div style={{ fontSize: '14px', color: '#6b7280', marginBottom: '8px' }}>Avg Performance</div>
              <div style={{ fontSize: '12px', color: '#6366f1', fontWeight: 600 }}>Target: 85%</div>
            </div>

            {/* Avg Uptime */}
            <div style={{ backgroundColor: 'white', borderRadius: '12px', padding: '20px', boxShadow: '0 2px 4px rgba(0,0,0,0.1)', border: '1px solid #10b981' }}>
              <div style={{ fontSize: '36px', fontWeight: 700, color: '#059669', marginBottom: '8px' }}>{kpis.avgUptime}%</div>
              <div style={{ fontSize: '14px', color: '#6b7280', marginBottom: '8px' }}>Avg Uptime</div>
              <div style={{ fontSize: '12px', color: '#10b981', fontWeight: 600 }}>Target: 95%</div>
            </div>

            {/* Consumables Expiring */}
            <div style={{ backgroundColor: 'white', borderRadius: '12px', padding: '20px', boxShadow: '0 2px 4px rgba(0,0,0,0.1)', border: '1px solid #f59e0b' }}>
              <div style={{ fontSize: '36px', fontWeight: 700, color: '#d97706', marginBottom: '8px' }}>{kpis.consumablesExpiring}</div>
              <div style={{ fontSize: '14px', color: '#6b7280', marginBottom: '8px' }}>Consumables Expiring</div>
              <div style={{ fontSize: '12px', color: '#f59e0b', fontWeight: 600 }}>Next 90 days</div>
            </div>

            {/* Low Stock Parts */}
            <div style={{ backgroundColor: 'white', borderRadius: '12px', padding: '20px', boxShadow: '0 2px 4px rgba(0,0,0,0.1)', border: '1px solid ' + (kpis.lowStockParts > 0 ? '#ef4444' : '#10b981') }}>
              <div style={{ fontSize: '36px', fontWeight: 700, color: kpis.lowStockParts > 0 ? '#dc2626' : '#059669', marginBottom: '8px' }}>{kpis.lowStockParts}</div>
              <div style={{ fontSize: '14px', color: '#6b7280', marginBottom: '8px' }}>Low Stock Parts</div>
              <div style={{ fontSize: '12px', color: kpis.lowStockParts > 0 ? '#ef4444' : '#10b981', fontWeight: 600 }}>
                {kpis.lowStockParts > 0 ? '⚠ Order needed' : '✓ Stock OK'}
              </div>
            </div>
          </div>

          {/* Quick Actions Section */}
          <div style={{ backgroundColor: 'white', borderRadius: '12px', padding: '24px', marginBottom: '24px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
            <h2 style={{ fontSize: '18px', fontWeight: 600, marginBottom: '16px' }}>Quick Actions</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
              {/* Add Equipment */}
              <button
                onClick={() => handleQuickAction('add')}
                style={{
                  padding: '16px',
                  background: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)',
                  border: 'none',
                  borderRadius: '12px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  transition: 'transform 0.2s',
                  color: 'white'
                }}
                onMouseOver={(e) => e.currentTarget.style.transform = 'scale(1.02)'}
                onMouseOut={(e) => e.currentTarget.style.transform = 'scale(1)'}
              >
                <Plus size={24} />
                <div style={{ textAlign: 'left' }}>
                  <div style={{ fontWeight: 600, fontSize: '14px' }}>Add Equipment</div>
                  <div style={{ fontSize: '12px', opacity: 0.9 }}>Register new device</div>
                </div>
              </button>
              
              {/* Schedule Maintenance */}
              <button
                onClick={() => handleQuickAction('schedule')}
                style={{
                  padding: '16px',
                  background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                  border: 'none',
                  borderRadius: '12px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  transition: 'transform 0.2s',
                  color: 'white'
                }}
                onMouseOver={(e) => e.currentTarget.style.transform = 'scale(1.02)'}
                onMouseOut={(e) => e.currentTarget.style.transform = 'scale(1)'}
              >
                <Wrench size={24} />
                <div style={{ textAlign: 'left' }}>
                  <div style={{ fontWeight: 600, fontSize: '14px' }}>Schedule Maintenance</div>
                  <div style={{ fontSize: '12px', opacity: 0.9 }}>Plan preventive tasks</div>
                </div>
              </button>
              
              {/* Order Spare Parts */}
              <button
                onClick={() => handleQuickAction('order')}
                style={{
                  padding: '16px',
                  background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
                  border: 'none',
                  borderRadius: '12px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  transition: 'transform 0.2s',
                  color: 'white'
                }}
                onMouseOver={(e) => e.currentTarget.style.transform = 'scale(1.02)'}
                onMouseOut={(e) => e.currentTarget.style.transform = 'scale(1)'}
              >
                <ShoppingCart size={24} />
                <div style={{ textAlign: 'left' }}>
                  <div style={{ fontWeight: 600, fontSize: '14px' }}>Order Spare Parts</div>
                  <div style={{ fontSize: '12px', opacity: 0.9 }}>Replenish inventory</div>
                </div>
              </button>
              
              {/* Generate Report */}
              <button
                onClick={() => handleQuickAction('report')}
                style={{
                  padding: '16px',
                  background: 'linear-gradient(135deg, #8b5cf6 0%, #7c3aed 100%)',
                  border: 'none',
                  borderRadius: '12px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  transition: 'transform 0.2s',
                  color: 'white'
                }}
                onMouseOver={(e) => e.currentTarget.style.transform = 'scale(1.02)'}
                onMouseOut={(e) => e.currentTarget.style.transform = 'scale(1)'}
              >
                <FileText size={24} />
                <div style={{ textAlign: 'left' }}>
                  <div style={{ fontWeight: 600, fontSize: '14px' }}>Generate Report</div>
                  <div style={{ fontSize: '12px', opacity: 0.9 }}>Export analytics</div>
                </div>
              </button>
              
              {/* Schedule Calibration */}
              <button
                onClick={() => handleQuickAction('calibrate')}
                style={{
                  padding: '16px',
                  background: 'linear-gradient(135deg, #ec4899 0%, #db2777 100%)',
                  border: 'none',
                  borderRadius: '12px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  transition: 'transform 0.2s',
                  color: 'white'
                }}
                onMouseOver={(e) => e.currentTarget.style.transform = 'scale(1.02)'}
                onMouseOut={(e) => e.currentTarget.style.transform = 'scale(1)'}
              >
                <Zap size={24} />
                <div style={{ textAlign: 'left' }}>
                  <div style={{ fontWeight: 600, fontSize: '14px' }}>Schedule Calibration</div>
                  <div style={{ fontSize: '12px', opacity: 0.9 }}>Equipment calibration</div>
                </div>
              </button>
              
              {/* Audit Trail */}
              <button
                onClick={() => handleQuickAction('audit')}
                style={{
                  padding: '16px',
                  background: 'linear-gradient(135deg, #14b8a6 0%, #0d9488 100%)',
                  border: 'none',
                  borderRadius: '12px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  transition: 'transform 0.2s',
                  color: 'white'
                }}
                onMouseOver={(e) => e.currentTarget.style.transform = 'scale(1.02)'}
                onMouseOut={(e) => e.currentTarget.style.transform = 'scale(1)'}
              >
                <ClipboardCheck size={24} />
                <div style={{ textAlign: 'left' }}>
                  <div style={{ fontWeight: 600, fontSize: '14px' }}>Audit Trail</div>
                  <div style={{ fontSize: '12px', opacity: 0.9 }}>View change history</div>
                </div>
              </button>
            </div>
          </div>

          {/* Equipment Status Overview */}
          <div style={{ backgroundColor: 'white', borderRadius: '12px', padding: '24px', marginBottom: '24px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
            <h2 style={{ fontSize: '18px', fontWeight: 600, marginBottom: '16px' }}>Equipment Status Overview</h2>
            <div style={{ display: 'flex', gap: '16px', marginBottom: '24px' }}>
              <input
                type="text"
                placeholder="Search equipment..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                style={{
                  flex: 1,
                  padding: '10px 16px',
                  border: '1px solid #e5e7eb',
                  borderRadius: '8px',
                  fontSize: '14px'
                }}
              />
              <select
                value={filters.department}
                onChange={(e) => setFilters(prev => ({ ...prev, department: e.target.value }))}
                style={{ padding: '10px 16px', border: '1px solid #e5e7eb', borderRadius: '8px', fontSize: '14px' }}
              >
                <option value="All">All Departments</option>
                <option value="QC">QC</option>
                <option value="Manufacturing">Manufacturing</option>
                <option value="Utilities">Utilities</option>
              </select>
              <select
                value={filters.status}
                onChange={(e) => setFilters(prev => ({ ...prev, status: e.target.value }))}
                style={{ padding: '10px 16px', border: '1px solid #e5e7eb', borderRadius: '8px', fontSize: '14px' }}
              >
                <option value="All">All Status</option>
                <option value="Qualified">Qualified</option>
                <option value="In Progress">In Progress</option>
                <option value="Overdue">Overdue</option>
                <option value="Pending">Pending</option>
              </select>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', fontSize: '13px', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ borderBottom: '2px solid #e5e7eb', textAlign: 'left' }}>
                    <th style={{ padding: '12px 8px', fontWeight: 600 }}>Equipment ID</th>
                    <th style={{ padding: '12px 8px', fontWeight: 600 }}>Type</th>
                    <th style={{ padding: '12px 8px', fontWeight: 600 }}>Manufacturer</th>
                    <th style={{ padding: '12px 8px', fontWeight: 600 }}>Status</th>
                    <th style={{ padding: '12px 8px', fontWeight: 600 }}>Next Due</th>
                    <th style={{ padding: '12px 8px', fontWeight: 600 }}>Risk</th>
                    <th style={{ padding: '12px 8px', fontWeight: 600 }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredEquipment.map(eq => (
                    <tr key={eq.equipment_id} style={{ borderBottom: '1px solid #f3f4f6' }}>
                      <td style={{ padding: '12px 8px', fontWeight: 500 }}>{eq.equipment_id}</td>
                      <td style={{ padding: '12px 8px' }}>{eq.equipment_type}</td>
                      <td style={{ padding: '12px 8px' }}>{eq.manufacturer} {eq.model}</td>
                      <td style={{ padding: '12px 8px' }}>
                        <span style={{
                          padding: '4px 8px',
                          borderRadius: '4px',
                          fontSize: '11px',
                          fontWeight: 600,
                          backgroundColor: eq.current_status === 'Qualified' ? '#d1fae5' : 
                                         eq.current_status === 'Overdue' ? '#fee2e2' : '#dbeafe',
                          color: eq.current_status === 'Qualified' ? '#065f46' : 
                                eq.current_status === 'Overdue' ? '#991b1b' : '#1e40af'
                        }}>
                          {eq.current_status}
                        </span>
                      </td>
                      <td style={{ padding: '12px 8px' }}>{formatDate(eq.next_requal_due)}</td>
                      <td style={{ padding: '12px 8px' }}>
                        <span style={{
                          padding: '4px 8px',
                          borderRadius: '4px',
                          fontSize: '11px',
                          fontWeight: 600,
                          backgroundColor: eq.risk_level === 'High' ? '#fee2e2' : 
                                         eq.risk_level === 'Medium' ? '#fed7aa' : '#d1fae5',
                          color: eq.risk_level === 'High' ? '#991b1b' : 
                                eq.risk_level === 'Medium' ? '#92400e' : '#065f46'
                        }}>
                          {eq.risk_level}
                        </span>
                      </td>
                      <td style={{ padding: '12px 8px' }}>
                        <div style={{ display: 'flex', gap: '8px' }}>
                          <button
                            onClick={() => handleViewHistory(eq)}
                            style={{
                              padding: '6px',
                              backgroundColor: '#f3f4f6',
                              border: 'none',
                              borderRadius: '4px',
                              cursor: 'pointer'
                            }}
                            title="View History"
                          >
                            <Eye size={16} />
                          </button>
                          <button
                            onClick={() => handleScheduleMaintenance(eq)}
                            style={{
                              padding: '6px',
                              backgroundColor: '#dbeafe',
                              border: 'none',
                              borderRadius: '4px',
                              cursor: 'pointer'
                            }}
                            title="Schedule Maintenance"
                          >
                            <Wrench size={16} />
                          </button>
                          <button
                            onClick={() => handleScheduleCalibration(eq)}
                            style={{
                              padding: '6px',
                              backgroundColor: '#e0e7ff',
                              border: 'none',
                              borderRadius: '4px',
                              cursor: 'pointer'
                            }}
                            title="Schedule Calibration"
                          >
                            <ClipboardCheck size={16} />
                          </button>
                          <button
                            onClick={() => handleDeleteEquipment(eq)}
                            style={{
                              padding: '6px',
                              backgroundColor: '#fee2e2',
                              border: 'none',
                              borderRadius: '4px',
                              cursor: 'pointer'
                            }}
                            title="Delete"
                          >
                            <Trash2 size={16} />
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
      )}

      {/* Equipment Tab */}
      {activeTab === 'equipment' && (
        <div>
          <div style={{ backgroundColor: 'white', borderRadius: '12px', padding: '24px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
            <h2 style={{ fontSize: '18px', fontWeight: 600, marginBottom: '16px' }}>Equipment Details</h2>
            
            {/* Enhanced Filter Bar with Equipment Dropdown */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px', marginBottom: '24px' }}>
              <select
                value={filters.equipment}
                onChange={(e) => setFilters(prev => ({ ...prev, equipment: e.target.value }))}
                style={{ padding: '10px 16px', border: '1px solid #e5e7eb', borderRadius: '8px', fontSize: '14px' }}
              >
                <option value="All">All Equipment</option>
                {equipment.map(eq => (
                  <option key={eq.equipment_id} value={eq.equipment_id}>{eq.equipment_id}</option>
                ))}
              </select>
              <select
                value={filters.department}
                onChange={(e) => setFilters(prev => ({ ...prev, department: e.target.value }))}
                style={{ padding: '10px 16px', border: '1px solid #e5e7eb', borderRadius: '8px', fontSize: '14px' }}
              >
                <option value="All">All Departments</option>
                <option value="QC">QC</option>
                <option value="Manufacturing">Manufacturing</option>
                <option value="Utilities">Utilities</option>
              </select>
              <select
                value={filters.status}
                onChange={(e) => setFilters(prev => ({ ...prev, status: e.target.value }))}
                style={{ padding: '10px 16px', border: '1px solid #e5e7eb', borderRadius: '8px', fontSize: '14px' }}
              >
                <option value="All">All Statuses</option>
                <option value="Qualified">Qualified</option>
                <option value="In Progress">In Progress</option>
                <option value="Overdue">Overdue</option>
                <option value="Pending">Pending</option>
              </select>
              <select
                value={filters.lifecycle}
                onChange={(e) => setFilters(prev => ({ ...prev, lifecycle: e.target.value }))}
                style={{ padding: '10px 16px', border: '1px solid #e5e7eb', borderRadius: '8px', fontSize: '14px' }}
              >
                <option value="All">All Lifecycle Stages</option>
                <option value="New">New</option>
                <option value="Active">Active</option>
                <option value="Aging">Aging</option>
                <option value="End-of-Life">End-of-Life</option>
              </select>
              <select
                value={filters.risk}
                onChange={(e) => setFilters(prev => ({ ...prev, risk: e.target.value }))}
                style={{ padding: '10px 16px', border: '1px solid #e5e7eb', borderRadius: '8px', fontSize: '14px' }}
              >
                <option value="All">All Risk Levels</option>
                <option value="High">High Risk</option>
                <option value="Medium">Medium Risk</option>
                <option value="Low">Low Risk</option>
              </select>
            </div>

            <div style={{ display: 'grid', gap: '16px' }}>
              {filteredEquipment.map(eq => (
                <div key={eq.equipment_id} style={{
                  padding: '20px',
                  border: '1px solid #e5e7eb',
                  borderRadius: '8px',
                  backgroundColor: '#fafafa'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px' }}>
                    <div>
                      <h3 style={{ fontSize: '16px', fontWeight: 600, marginBottom: '4px' }}>{eq.equipment_id}</h3>
                      <p style={{ fontSize: '13px', color: '#6b7280' }}>{eq.manufacturer} {eq.model}</p>
                    </div>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button
                        onClick={() => handleViewHistory(eq)}
                        style={{
                          padding: '8px 16px',
                          backgroundColor: '#6366f1',
                          color: 'white',
                          border: 'none',
                          borderRadius: '6px',
                          cursor: 'pointer',
                          fontSize: '13px',
                          fontWeight: 500
                        }}
                      >
                        View History
                      </button>
                      <button
                        onClick={() => handleScheduleMaintenance(eq)}
                        style={{
                          padding: '8px 16px',
                          backgroundColor: '#10b981',
                          color: 'white',
                          border: 'none',
                          borderRadius: '6px',
                          cursor: 'pointer',
                          fontSize: '13px',
                          fontWeight: 500
                        }}
                      >
                        Schedule
                      </button>
                      <button
                        onClick={() => handleDeleteEquipment(eq)}
                        style={{
                          padding: '8px 16px',
                          backgroundColor: '#ef4444',
                          color: 'white',
                          border: 'none',
                          borderRadius: '6px',
                          cursor: 'pointer',
                          fontSize: '13px',
                          fontWeight: 500
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                  
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px', fontSize: '13px' }}>
                    <div>
                      <span style={{ color: '#6b7280' }}>Department:</span>
                      <span style={{ marginLeft: '8px', fontWeight: 500 }}>{eq.department}</span>
                    </div>
                    <div>
                      <span style={{ color: '#6b7280' }}>Serial Number:</span>
                      <span style={{ marginLeft: '8px', fontWeight: 500 }}>{eq.serial_number || 'N/A'}</span>
                    </div>
                    <div>
                      <span style={{ color: '#6b7280' }}>Installation Date:</span>
                      <span style={{ marginLeft: '8px', fontWeight: 500 }}>{formatDate(eq.installation_date)}</span>
                    </div>
                    <div>
                      <span style={{ color: '#6b7280' }}>Warranty Expiry:</span>
                      <span style={{ marginLeft: '8px', fontWeight: 500 }}>{formatDate(eq.warranty_expiry)}</span>
                    </div>
                    <div>
                      <span style={{ color: '#6b7280' }}>Performance:</span>
                      <span style={{ marginLeft: '8px', fontWeight: 500 }}>{eq.performance_score}%</span>
                    </div>
                    <div>
                      <span style={{ color: '#6b7280' }}>Uptime:</span>
                      <span style={{ marginLeft: '8px', fontWeight: 500 }}>{eq.uptime_percentage}%</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Maintenance Tab */}
      {activeTab === 'maintenance' && (
        <div>
          {/* Maintenance Schedule Overview */}
          <div style={{ backgroundColor: 'white', borderRadius: '12px', padding: '24px', marginBottom: '24px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
            <h2 style={{ fontSize: '18px', fontWeight: 600, marginBottom: '16px' }}>Maintenance Schedule Overview</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '16px', marginBottom: '20px' }}>
              <div style={{ padding: '16px', backgroundColor: '#dbeafe', borderRadius: '8px', border: '1px solid #93c5fd' }}>
                <div style={{ fontSize: '28px', fontWeight: 700, color: '#1e40af', marginBottom: '4px' }}>
                  {equipment.reduce((acc, eq) => acc + (eq.total_maintenance_events || 0), 0)}
                </div>
                <div style={{ fontSize: '13px', color: '#1e3a8a' }}>Total Maintenance Events</div>
              </div>
              <div style={{ padding: '16px', backgroundColor: '#fef3c7', borderRadius: '8px', border: '1px solid #fcd34d' }}>
                <div style={{ fontSize: '28px', fontWeight: 700, color: '#92400e', marginBottom: '4px' }}>
                  {equipment.filter(eq => eq.next_maintenance_due && new Date(eq.next_maintenance_due) < new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)).length}
                </div>
                <div style={{ fontSize: '13px', color: '#78350f' }}>Due in Next 30 Days</div>
              </div>
              <div style={{ padding: '16px', backgroundColor: '#d1fae5', borderRadius: '8px', border: '1px solid #6ee7b7' }}>
                <div style={{ fontSize: '28px', fontWeight: 700, color: '#065f46', marginBottom: '4px' }}>
                  {equipment.filter(eq => eq.last_maintenance_date && new Date(eq.last_maintenance_date) > new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)).length}
                </div>
                <div style={{ fontSize: '13px', color: '#047857' }}>Completed This Month</div>
              </div>
            </div>
          </div>

          <div style={{ backgroundColor: 'white', borderRadius: '12px', padding: '24px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
            <h2 style={{ fontSize: '18px', fontWeight: 600, marginBottom: '16px' }}>Maintenance Management</h2>
            <div style={{ marginBottom: '16px' }}>
              <button
                onClick={() => {
                  setMaintenanceForm({
                    maintenance_type: 'Preventive',
                    frequency: 'Quarterly',
                    status: 'Scheduled',
                    assigned_to: 'Maintenance Team',
                    scheduled_date: new Date().toISOString().split('T')[0],
                    description: '',
                    equipment_id: ''
                  });
                  setModalType('scheduleNewMaintenance');
                  setShowModal(true);
                }}
                style={{
                  padding: '10px 20px',
                  backgroundColor: '#10b981',
                  color: 'white',
                  border: 'none',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  fontWeight: 500
                }}
              >
                <Plus size={20} />
                Schedule New Maintenance
              </button>
            </div>
            
            <div style={{ display: 'grid', gap: '16px' }}>
              {filteredEquipment.map(eq => (
                <div key={eq.equipment_id} style={{
                  padding: '16px',
                  border: '1px solid #e5e7eb',
                  borderRadius: '8px',
                  backgroundColor: '#fafafa'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <h3 style={{ fontSize: '15px', fontWeight: 600, marginBottom: '4px' }}>{eq.equipment_id}</h3>
                      <p style={{ fontSize: '13px', color: '#6b7280' }}>
                        Last Maintenance: {formatDate(eq.last_maintenance_date)} | 
                        Next Due: {formatDate(eq.next_maintenance_due)}
                      </p>
                    </div>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button
                        onClick={() => handleViewHistory(eq)}
                        style={{
                          padding: '8px 16px',
                          backgroundColor: '#6366f1',
                          color: 'white',
                          border: 'none',
                          borderRadius: '6px',
                          cursor: 'pointer',
                          fontSize: '13px',
                          fontWeight: 500
                        }}
                      >
                        View History
                      </button>
                      <button
                        onClick={() => handleScheduleMaintenance(eq)}
                        style={{
                          padding: '8px 16px',
                          backgroundColor: '#10b981',
                          color: 'white',
                          border: 'none',
                          borderRadius: '6px',
                          cursor: 'pointer',
                          fontSize: '13px',
                          fontWeight: 500
                        }}
                      >
                        Schedule
                      </button>
                      <button
                        onClick={() => handleScheduleCalibration(eq)}
                        style={{
                          padding: '8px 16px',
                          backgroundColor: '#8b5cf6',
                          color: 'white',
                          border: 'none',
                          borderRadius: '6px',
                          cursor: 'pointer',
                          fontSize: '13px',
                          fontWeight: 500
                        }}
                      >
                        Calibrate
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Inventory Tab - Keep existing structure */}
      {activeTab === 'inventory' && (
        <div>
          {/* Equipment Inventory */}
          <div style={{ backgroundColor: 'white', borderRadius: '12px', padding: '24px', marginBottom: '24px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
            <h2 style={{ fontSize: '18px', fontWeight: 600, marginBottom: '16px' }}>Equipment Inventory</h2>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', fontSize: '13px', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ borderBottom: '2px solid #e5e7eb', textAlign: 'left' }}>
                    <th style={{ padding: '12px 8px', fontWeight: 600 }}>ID</th>
                    <th style={{ padding: '12px 8px', fontWeight: 600 }}>Manufacturer</th>
                    <th style={{ padding: '12px 8px', fontWeight: 600 }}>Model</th>
                    <th style={{ padding: '12px 8px', fontWeight: 600 }}>Serial</th>
                    <th style={{ padding: '12px 8px', fontWeight: 600 }}>Installation</th>
                    <th style={{ padding: '12px 8px', fontWeight: 600 }}>Warranty</th>
                    <th style={{ padding: '12px 8px', fontWeight: 600 }}>Lifecycle</th>
                    <th style={{ padding: '12px 8px', fontWeight: 600 }}>Hours</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredEquipment.map(eq => (
                    <tr key={eq.equipment_id} style={{ borderBottom: '1px solid #f3f4f6' }}>
                      <td style={{ padding: '12px 8px', fontWeight: 500 }}>{eq.equipment_id}</td>
                      <td style={{ padding: '12px 8px' }}>{eq.manufacturer}</td>
                      <td style={{ padding: '12px 8px' }}>{eq.model}</td>
                      <td style={{ padding: '12px 8px' }}>{eq.serial_number || 'N/A'}</td>
                      <td style={{ padding: '12px 8px' }}>{formatDate(eq.installation_date)}</td>
                      <td style={{ padding: '12px 8px' }}>{formatDate(eq.warranty_expiry)}</td>
                      <td style={{ padding: '12px 8px' }}>
                        <span style={{
                          padding: '4px 8px',
                          borderRadius: '4px',
                          fontSize: '11px',
                          fontWeight: 600,
                          backgroundColor: eq.lifecycle_stage === 'New' ? '#dbeafe' : 
                                         eq.lifecycle_stage === 'Active' ? '#d1fae5' : 
                                         eq.lifecycle_stage === 'Aging' ? '#fed7aa' : '#fee2e2',
                          color: eq.lifecycle_stage === 'New' ? '#1e40af' : 
                                eq.lifecycle_stage === 'Active' ? '#065f46' : 
                                eq.lifecycle_stage === 'Aging' ? '#92400e' : '#991b1b'
                        }}>
                          {eq.lifecycle_stage}
                        </span>
                      </td>
                      <td style={{ padding: '12px 8px' }}>{eq.operational_hours?.toLocaleString() || 'N/A'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Spare Parts Inventory */}
          <div style={{ backgroundColor: 'white', borderRadius: '12px', padding: '24px', marginBottom: '24px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
            <h2 style={{ fontSize: '18px', fontWeight: 600, marginBottom: '16px' }}>Spare Parts Inventory</h2>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', fontSize: '13px', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ borderBottom: '2px solid #e5e7eb', textAlign: 'left' }}>
                    <th style={{ padding: '12px 8px', fontWeight: 600 }}>Part ID</th>
                    <th style={{ padding: '12px 8px', fontWeight: 600 }}>Name</th>
                    <th style={{ padding: '12px 8px', fontWeight: 600 }}>Number</th>
                    <th style={{ padding: '12px 8px', fontWeight: 600 }}>Available</th>
                    <th style={{ padding: '12px 8px', fontWeight: 600 }}>Min Stock</th>
                    <th style={{ padding: '12px 8px', fontWeight: 600 }}>Supplier</th>
                    <th style={{ padding: '12px 8px', fontWeight: 600 }}>Lead Time</th>
                    <th style={{ padding: '12px 8px', fontWeight: 600 }}>Cost</th>
                    <th style={{ padding: '12px 8px', fontWeight: 600 }}>Location</th>
                    <th style={{ padding: '12px 8px', fontWeight: 600 }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredEquipment.flatMap(eq => 
                    (eq.spare_parts || []).map(part => (
                      <tr key={`${eq.equipment_id}-${part.part_id}`} style={{
                        borderBottom: '1px solid #f3f4f6',
                        backgroundColor: part.quantity_available <= part.minimum_stock ? '#fef3c7' : 'white'
                      }}>
                        <td style={{ padding: '12px 8px', fontWeight: 500 }}>{part.part_id}</td>
                        <td style={{ padding: '12px 8px' }}>{part.part_name}</td>
                        <td style={{ padding: '12px 8px' }}>{part.part_number}</td>
                        <td style={{ padding: '12px 8px', fontWeight: 600, color: part.quantity_available <= part.minimum_stock ? '#92400e' : '#374151' }}>
                          {part.quantity_available}
                        </td>
                        <td style={{ padding: '12px 8px' }}>{part.minimum_stock}</td>
                        <td style={{ padding: '12px 8px' }}>{part.supplier}</td>
                        <td style={{ padding: '12px 8px' }}>{part.lead_time_days} days</td>
                        <td style={{ padding: '12px 8px' }}>${part.unit_cost?.toFixed(2) || 'N/A'}</td>
                        <td style={{ padding: '12px 8px' }}>{part.location || 'N/A'}</td>
                        <td style={{ padding: '12px 8px' }}>
                          <button
                            onClick={() => handleOrderSpareParts(part, eq)}
                            style={{
                              padding: '6px 12px',
                              backgroundColor: part.quantity_available <= part.minimum_stock ? '#ef4444' : '#6366f1',
                              color: 'white',
                              border: 'none',
                              borderRadius: '4px',
                              cursor: 'pointer',
                              fontSize: '12px',
                              fontWeight: 500
                            }}
                          >
                            Order
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Consumables Inventory */}
          <div style={{ backgroundColor: 'white', borderRadius: '12px', padding: '24px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
            <h2 style={{ fontSize: '18px', fontWeight: 600, marginBottom: '16px' }}>Consumables Inventory</h2>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', fontSize: '13px', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ borderBottom: '2px solid #e5e7eb', textAlign: 'left' }}>
                    <th style={{ padding: '12px 8px', fontWeight: 600 }}>ID</th>
                    <th style={{ padding: '12px 8px', fontWeight: 600 }}>Name</th>
                    <th style={{ padding: '12px 8px', fontWeight: 600 }}>Lot</th>
                    <th style={{ padding: '12px 8px', fontWeight: 600 }}>Expiry</th>
                    <th style={{ padding: '12px 8px', fontWeight: 600 }}>Days</th>
                    <th style={{ padding: '12px 8px', fontWeight: 600 }}>Quantity</th>
                    <th style={{ padding: '12px 8px', fontWeight: 600 }}>Reorder Point</th>
                    <th style={{ padding: '12px 8px', fontWeight: 600 }}>Cost</th>
                    <th style={{ padding: '12px 8px', fontWeight: 600 }}>Location</th>
                    <th style={{ padding: '12px 8px', fontWeight: 600 }}>Status</th>
                    <th style={{ padding: '12px 8px', fontWeight: 600 }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredEquipment.flatMap(eq => 
                    (eq.consumables || []).map(con => {
                      const daysToExpiry = calculateDaysToExpiry(con.expiry_date);
                      const status = getExpiryStatus(daysToExpiry);
                      return (
                        <tr key={`${eq.equipment_id}-${con.consumable_id}`} style={{
                          borderBottom: '1px solid #f3f4f6',
                          backgroundColor: status.bgColor
                        }}>
                          <td style={{ padding: '12px 8px', fontWeight: 500 }}>{con.consumable_id}</td>
                          <td style={{ padding: '12px 8px' }}>{con.consumable_name}</td>
                          <td style={{ padding: '12px 8px' }}>{con.lot_number}</td>
                          <td style={{ padding: '12px 8px' }}>{formatDate(con.expiry_date)}</td>
                          <td style={{ padding: '12px 8px', fontWeight: 600, color: status.color }}>{daysToExpiry}</td>
                          <td style={{ padding: '12px 8px' }}>{con.quantity_remaining} {con.unit}</td>
                          <td style={{ padding: '12px 8px' }}>{con.reorder_point} {con.unit}</td>
                          <td style={{ padding: '12px 8px' }}>${con.unit_cost?.toFixed(2) || 'N/A'}</td>
                          <td style={{ padding: '12px 8px' }}>{con.location || 'N/A'}</td>
                          <td style={{ padding: '12px 8px' }}>
                            <span style={{
                              padding: '4px 8px',
                              borderRadius: '4px',
                              fontSize: '11px',
                              fontWeight: 600,
                              color: status.color
                            }}>
                              {status.label}
                            </span>
                          </td>
                          <td style={{ padding: '12px 8px' }}>
                            <button
                              onClick={() => handleReorderConsumable(con, eq)}
                              style={{
                                padding: '6px 12px',
                                backgroundColor: daysToExpiry <= 30 || con.quantity_remaining <= con.reorder_point ? '#ef4444' : '#6366f1',
                                color: 'white',
                                border: 'none',
                                borderRadius: '4px',
                                cursor: 'pointer',
                                fontSize: '12px',
                                fontWeight: 500
                              }}
                            >
                              Reorder
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Trending Tab - ENHANCED */}
      {activeTab === 'trending' && (
        <div>
          <div style={{ backgroundColor: 'white', borderRadius: '12px', padding: '24px', marginBottom: '24px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
              <h2 style={{ fontSize: '18px', fontWeight: 600 }}>Trending Analysis</h2>
              <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                <select
                  value={trendPeriod}
                  onChange={(e) => setTrendPeriod(e.target.value as any)}
                  style={{ padding: '8px 16px', border: '1px solid #e5e7eb', borderRadius: '6px', fontSize: '14px' }}
                >
                  <option value="6m">Last 6 Months</option>
                  <option value="12m">Last 12 Months</option>
                  <option value="24m">Last 24 Months</option>
                  <option value="custom">Custom Range</option>
                </select>
                {trendPeriod === 'custom' && (
                  <>
                    <input
                      type="date"
                      value={trendStartDate}
                      onChange={(e) => setTrendStartDate(e.target.value)}
                      style={{ padding: '8px', border: '1px solid #e5e7eb', borderRadius: '6px', fontSize: '14px' }}
                    />
                    <span>to</span>
                    <input
                      type="date"
                      value={trendEndDate}
                      onChange={(e) => setTrendEndDate(e.target.value)}
                      style={{ padding: '8px', border: '1px solid #e5e7eb', borderRadius: '6px', fontSize: '14px' }}
                    />
                  </>
                )}
                <button
                  onClick={handleUpdateTrending}
                  style={{
                    padding: '8px 16px',
                    backgroundColor: '#6366f1',
                    color: 'white',
                    border: 'none',
                    borderRadius: '6px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    fontSize: '14px',
                    fontWeight: 500
                  }}
                >
                  <RefreshCw size={16} />
                  Update
                </button>
                <button
                  onClick={handleExportTrending}
                  style={{
                    padding: '8px 16px',
                    backgroundColor: '#10b981',
                    color: 'white',
                    border: 'none',
                    borderRadius: '6px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    fontSize: '14px',
                    fontWeight: 500
                  }}
                >
                  <Download size={16} />
                  Export
                </button>
              </div>
            </div>

            <div style={{ display: 'grid', gap: '24px' }}>
              {/* Equipment Status Trend */}
              <div style={{ padding: '20px', border: '1px solid #e5e7eb', borderRadius: '8px' }}>
                <h3 style={{ fontSize: '16px', fontWeight: 600, marginBottom: '16px' }}>Equipment Qualification Status Trends</h3>
                <div style={{ height: '250px', display: 'flex', alignItems: 'flex-end', gap: '4px' }}>
                  {trendData.map((item, index) => {
                    const total = item.qualified + item.inProgress + item.overdue;
                    const maxHeight = 200;
                    const qualifiedHeight = (item.qualified / total) * maxHeight;
                    const inProgressHeight = (item.inProgress / total) * maxHeight;
                    const overdueHeight = (item.overdue / total) * maxHeight;
                    
                    return (
                      <div key={index} style={{ flex: 1, display: 'flex', flexDirection: 'column-reverse', alignItems: 'center' }}>
                        <div style={{ width: '100%', display: 'flex', flexDirection: 'column-reverse' }}>
                          <div style={{ backgroundColor: '#10b981', height: `${qualifiedHeight}px` }} title={`Qualified: ${item.qualified}`} />
                          <div style={{ backgroundColor: '#3b82f6', height: `${inProgressHeight}px` }} title={`In Progress: ${item.inProgress}`} />
                          <div style={{ backgroundColor: '#ef4444', height: `${overdueHeight}px` }} title={`Overdue: ${item.overdue}`} />
                        </div>
                        {index % 2 === 0 && (
                          <div style={{ fontSize: '10px', marginTop: '4px', color: '#6b7280' }}>{item.month}</div>
                        )}
                      </div>
                    );
                  })}
                </div>
                <div style={{ display: 'flex', justifyContent: 'center', gap: '16px', marginTop: '16px', fontSize: '12px' }}>
                  <span><span style={{ display: 'inline-block', width: '12px', height: '12px', backgroundColor: '#10b981', marginRight: '4px' }} />Qualified</span>
                  <span><span style={{ display: 'inline-block', width: '12px', height: '12px', backgroundColor: '#3b82f6', marginRight: '4px' }} />In Progress</span>
                  <span><span style={{ display: 'inline-block', width: '12px', height: '12px', backgroundColor: '#ef4444', marginRight: '4px' }} />Overdue</span>
                </div>
              </div>

              {/* Performance & Uptime Analysis - RESTORED */}
              <div style={{ padding: '20px', border: '1px solid #e5e7eb', borderRadius: '8px' }}>
                <h3 style={{ fontSize: '16px', fontWeight: 600, marginBottom: '16px' }}>Performance & Uptime Analysis</h3>
                <div style={{ height: '250px', position: 'relative' }}>
                  <svg width="100%" height="200">
                    {[0, 25, 50, 75, 100].map(percent => (
                      <line
                        key={percent}
                        x1="0"
                        y1={`${percent}%`}
                        x2="100%"
                        y2={`${percent}%`}
                        stroke="#e5e7eb"
                        strokeDasharray="2,2"
                      />
                    ))}
                    {trendData.map((point, index) => {
                      if (index === 0) return null;
                      const prevPoint = trendData[index - 1];
                      const x1 = ((index - 1) / (trendData.length - 1)) * 100;
                      const x2 = (index / (trendData.length - 1)) * 100;
                      const y1Perf = ((100 - prevPoint.performanceScore) / 100) * 180;
                      const y2Perf = ((100 - point.performanceScore) / 100) * 180;
                      const y1Upt = ((100 - prevPoint.uptimePercentage) / 100) * 180;
                      const y2Upt = ((100 - point.uptimePercentage) / 100) * 180;
                      
                      return (
                        <g key={index}>
                          <line
                            x1={`${x1}%`}
                            y1={y1Perf}
                            x2={`${x2}%`}
                            y2={y2Perf}
                            stroke="#6366f1"
                            strokeWidth="2"
                          />
                          <line
                            x1={`${x1}%`}
                            y1={y1Upt}
                            x2={`${x2}%`}
                            y2={y2Upt}
                            stroke="#10b981"
                            strokeWidth="2"
                          />
                        </g>
                      );
                    })}
                  </svg>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: '#6b7280' }}>
                    {trendData.filter((_, i) => i % 2 === 0).map((point) => (
                      <span key={point.month}>{point.month}</span>
                    ))}
                  </div>
                </div>
                <div style={{ display: 'flex', justifyContent: 'center', gap: '16px', marginTop: '8px', fontSize: '12px' }}>
                  <span><span style={{ display: 'inline-block', width: '12px', height: '12px', backgroundColor: '#6366f1', marginRight: '4px' }} />Performance Score</span>
                  <span><span style={{ display: 'inline-block', width: '12px', height: '12px', backgroundColor: '#10b981', marginRight: '4px' }} />Uptime %</span>
                </div>
              </div>

              {/* Maintenance Events Trend - RESTORED */}
              <div style={{ padding: '20px', border: '1px solid #e5e7eb', borderRadius: '8px' }}>
                <h3 style={{ fontSize: '16px', fontWeight: 600, marginBottom: '16px' }}>Maintenance Events Trend</h3>
                <div style={{ height: '250px', position: 'relative' }}>
                  <svg width="100%" height="200">
                    {[0, 25, 50, 75, 100].map(percent => (
                      <line
                        key={percent}
                        x1="0"
                        y1={`${percent}%`}
                        x2="100%"
                        y2={`${percent}%`}
                        stroke="#e5e7eb"
                        strokeDasharray="2,2"
                      />
                    ))}
                    {trendData.map((point, index) => {
                      if (index === 0) return null;
                      const prevPoint = trendData[index - 1];
                      const maxEvents = Math.max(...trendData.map(d => d.maintenanceEvents));
                      const x1 = ((index - 1) / (trendData.length - 1)) * 100;
                      const x2 = (index / (trendData.length - 1)) * 100;
                      const y1 = ((maxEvents - prevPoint.maintenanceEvents) / maxEvents) * 180;
                      const y2 = ((maxEvents - point.maintenanceEvents) / maxEvents) * 180;
                      
                      return (
                        <line
                          key={index}
                          x1={`${x1}%`}
                          y1={y1}
                          x2={`${x2}%`}
                          y2={y2}
                          stroke="#f59e0b"
                          strokeWidth="2"
                        />
                      );
                    })}
                  </svg>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: '#6b7280' }}>
                    {trendData.filter((_, i) => i % 2 === 0).map((point) => (
                      <span key={point.month}>{point.month}</span>
                    ))}
                  </div>
                </div>
                <div style={{ display: 'flex', justifyContent: 'center', gap: '16px', marginTop: '8px', fontSize: '12px' }}>
                  <span><span style={{ display: 'inline-block', width: '12px', height: '12px', backgroundColor: '#f59e0b', marginRight: '4px' }} />Maintenance Events</span>
                </div>
              </div>

              {/* Operational Hours Tracking - RESTORED */}
              <div style={{ padding: '20px', border: '1px solid #e5e7eb', borderRadius: '8px' }}>
                <h3 style={{ fontSize: '16px', fontWeight: 600, marginBottom: '16px' }}>Operational Hours Tracking</h3>
                <div style={{ height: '250px', position: 'relative' }}>
                  <svg width="100%" height="200">
                    {[0, 25, 50, 75, 100].map(percent => (
                      <line
                        key={percent}
                        x1="0"
                        y1={`${percent}%`}
                        x2="100%"
                        y2={`${percent}%`}
                        stroke="#e5e7eb"
                        strokeDasharray="2,2"
                      />
                    ))}
                    {trendData.map((point, index) => {
                      if (index === 0) return null;
                      const prevPoint = trendData[index - 1];
                      const maxHours = Math.max(...trendData.map(d => d.operationalHours));
                      const minHours = Math.min(...trendData.map(d => d.operationalHours));
                      const range = maxHours - minHours;
                      const x1 = ((index - 1) / (trendData.length - 1)) * 100;
                      const x2 = (index / (trendData.length - 1)) * 100;
                      const y1 = ((maxHours - prevPoint.operationalHours) / range) * 180;
                      const y2 = ((maxHours - point.operationalHours) / range) * 180;
                      
                      return (
                        <line
                          key={index}
                          x1={`${x1}%`}
                          y1={y1}
                          x2={`${x2}%`}
                          y2={y2}
                          stroke="#8b5cf6"
                          strokeWidth="2"
                        />
                      );
                    })}
                  </svg>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: '#6b7280' }}>
                    {trendData.filter((_, i) => i % 2 === 0).map((point) => (
                      <span key={point.month}>{point.month}</span>
                    ))}
                  </div>
                </div>
                <div style={{ display: 'flex', justifyContent: 'center', gap: '16px', marginTop: '8px', fontSize: '12px' }}>
                  <span><span style={{ display: 'inline-block', width: '12px', height: '12px', backgroundColor: '#8b5cf6', marginRight: '4px' }} />Operational Hours</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Schedule Tab - NEW */}
      {activeTab === 'schedule' && (
        <div>
          {/* Master Schedule - Gantt Chart */}
          <div style={{ backgroundColor: 'white', borderRadius: '12px', padding: '24px', marginBottom: '24px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
            <h2 style={{ fontSize: '18px', fontWeight: 600, marginBottom: '24px' }}>Master Schedule - Next 6 Months</h2>
            
            {/* Gantt Chart */}
            <div style={{ overflowX: 'auto' }}>
              <div style={{ minWidth: '800px' }}>
                {/* Timeline Header */}
                <div style={{ display: 'grid', gridTemplateColumns: '150px repeat(6, 1fr)', gap: '0', marginBottom: '16px' }}>
                  <div style={{ fontWeight: 600, fontSize: '14px', padding: '8px' }}>Equipment</div>
                  <div style={{ textAlign: 'center', fontSize: '13px', fontWeight: 600, color: '#6b7280', padding: '8px' }}>Oct 2025</div>
                  <div style={{ textAlign: 'center', fontSize: '13px', fontWeight: 600, color: '#6b7280', padding: '8px' }}>Nov 2025</div>
                  <div style={{ textAlign: 'center', fontSize: '13px', fontWeight: 600, color: '#6b7280', padding: '8px' }}>Dec 2025</div>
                  <div style={{ textAlign: 'center', fontSize: '13px', fontWeight: 600, color: '#6b7280', padding: '8px' }}>Jan 2026</div>
                  <div style={{ textAlign: 'center', fontSize: '13px', fontWeight: 600, color: '#6b7280', padding: '8px' }}>Feb 2026</div>
                  <div style={{ textAlign: 'center', fontSize: '13px', fontWeight: 600, color: '#6b7280', padding: '8px' }}>Mar 2026</div>
                </div>

                {/* Equipment Row 1: QC-HPLC-001 */}
                <div style={{ display: 'grid', gridTemplateColumns: '150px repeat(6, 1fr)', gap: '0', marginBottom: '12px', alignItems: 'center' }}>
                  <div style={{ fontSize: '13px', fontWeight: 500, padding: '8px' }}>QC-HPLC-001</div>
                  <div style={{ position: 'relative', height: '36px', display: 'flex', alignItems: 'center' }}>
                    <div style={{
                      width: '90%',
                      height: '28px',
                      backgroundColor: '#3b82f6',
                      borderRadius: '4px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: 'white',
                      fontSize: '11px',
                      fontWeight: 600
                    }}>Maint</div>
                  </div>
                  <div style={{ position: 'relative', height: '36px', display: 'flex', alignItems: 'center' }}>
                    <div style={{
                      width: '90%',
                      height: '28px',
                      backgroundColor: '#10b981',
                      borderRadius: '4px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: 'white',
                      fontSize: '11px',
                      fontWeight: 600
                    }}>Requal</div>
                  </div>
                  <div style={{ height: '36px' }}></div>
                  <div style={{ height: '36px' }}></div>
                  <div style={{ position: 'relative', height: '36px', display: 'flex', alignItems: 'center' }}>
                    <div style={{
                      width: '90%',
                      height: '28px',
                      backgroundColor: '#f59e0b',
                      borderRadius: '4px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: 'white',
                      fontSize: '11px',
                      fontWeight: 600
                    }}>Warranty</div>
                  </div>
                  <div style={{ height: '36px' }}></div>
                </div>

                {/* Equipment Row 2: MFG-MIX-002 */}
                <div style={{ display: 'grid', gridTemplateColumns: '150px repeat(6, 1fr)', gap: '0', marginBottom: '12px', alignItems: 'center' }}>
                  <div style={{ fontSize: '13px', fontWeight: 500, padding: '8px' }}>MFG-MIX-002</div>
                  <div style={{ position: 'relative', height: '36px', display: 'flex', alignItems: 'center' }}>
                    <div style={{
                      width: '90%',
                      height: '28px',
                      backgroundColor: '#3b82f6',
                      borderRadius: '4px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: 'white',
                      fontSize: '11px',
                      fontWeight: 600
                    }}>Maint</div>
                  </div>
                  <div style={{ position: 'relative', height: '36px', display: 'flex', alignItems: 'center' }}>
                    <div style={{
                      width: '90%',
                      height: '28px',
                      backgroundColor: '#ef4444',
                      borderRadius: '4px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: 'white',
                      fontSize: '11px',
                      fontWeight: 600
                    }}>Requal</div>
                  </div>
                  <div style={{ height: '36px' }}></div>
                  <div style={{ height: '36px' }}></div>
                  <div style={{ position: 'relative', height: '36px', display: 'flex', alignItems: 'center' }}>
                    <div style={{
                      width: '90%',
                      height: '28px',
                      backgroundColor: '#f59e0b',
                      borderRadius: '4px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: 'white',
                      fontSize: '11px',
                      fontWeight: 600
                    }}>Warranty</div>
                  </div>
                  <div style={{ height: '36px' }}></div>
                </div>

                {/* Equipment Row 3: UTIL-WFI-003 */}
                <div style={{ display: 'grid', gridTemplateColumns: '150px repeat(6, 1fr)', gap: '0', marginBottom: '24px', alignItems: 'center' }}>
                  <div style={{ fontSize: '13px', fontWeight: 500, padding: '8px' }}>UTIL-WFI-003</div>
                  <div style={{ position: 'relative', height: '36px', display: 'flex', alignItems: 'center' }}>
                    <div style={{
                      width: '90%',
                      height: '28px',
                      backgroundColor: '#3b82f6',
                      borderRadius: '4px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: 'white',
                      fontSize: '11px',
                      fontWeight: 600
                    }}>Maint</div>
                  </div>
                  <div style={{ height: '36px' }}></div>
                  <div style={{ position: 'relative', height: '36px', display: 'flex', alignItems: 'center' }}>
                    <div style={{
                      width: '90%',
                      height: '28px',
                      backgroundColor: '#10b981',
                      borderRadius: '4px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: 'white',
                      fontSize: '11px',
                      fontWeight: 600
                    }}>Requal</div>
                  </div>
                  <div style={{ height: '36px' }}></div>
                  <div style={{ position: 'relative', height: '36px', display: 'flex', alignItems: 'center' }}>
                    <div style={{
                      width: '90%',
                      height: '28px',
                      backgroundColor: '#f59e0b',
                      borderRadius: '4px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: 'white',
                      fontSize: '11px',
                      fontWeight: 600
                    }}>Warranty</div>
                  </div>
                  <div style={{ height: '36px' }}></div>
                </div>

                {/* Legend */}
                <div style={{ paddingTop: '16px', borderTop: '1px solid #e5e7eb' }}>
                  <div style={{ fontSize: '14px', fontWeight: 600, marginBottom: '8px' }}>Legend:</div>
                  <div style={{ display: 'flex', gap: '20px', fontSize: '13px', flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <div style={{ width: '24px', height: '14px', backgroundColor: '#3b82f6', borderRadius: '2px' }}></div>
                      <span>Maintenance</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <div style={{ width: '24px', height: '14px', backgroundColor: '#10b981', borderRadius: '2px' }}></div>
                      <span>Requalification</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <div style={{ width: '24px', height: '14px', backgroundColor: '#f59e0b', borderRadius: '2px' }}></div>
                      <span>Warranty Expiry</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <div style={{ width: '24px', height: '14px', backgroundColor: '#ef4444', borderRadius: '2px' }}></div>
                      <span>Overdue</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Chronological Schedule Section - Preserved */}
          <div style={{ backgroundColor: 'white', borderRadius: '12px', padding: '24px', marginBottom: '24px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
              <h2 style={{ fontSize: '18px', fontWeight: 600 }}>Chronological Schedule</h2>
              <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                <label style={{ fontSize: '14px', color: '#6b7280' }}>View Period:</label>
                <select
                  value={schedulePeriod}
                  onChange={(e) => setSchedulePeriod(Number(e.target.value))}
                  style={{ padding: '8px 16px', border: '1px solid #e5e7eb', borderRadius: '6px', fontSize: '14px' }}
                >
                  <option value={1}>1 Month</option>
                  <option value={3}>3 Months</option>
                  <option value={6}>6 Months</option>
                  <option value={9}>9 Months</option>
                  <option value={12}>12 Months</option>
                </select>
              </div>
            </div>

            {/* Equipment Purchase Schedule */}
            <div style={{ marginBottom: '24px' }}>
              <h3 style={{ fontSize: '16px', fontWeight: 600, marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Package size={20} style={{ color: '#6366f1' }} />
                Equipment Purchase Schedule
              </h3>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', fontSize: '13px', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr style={{ borderBottom: '2px solid #e5e7eb', textAlign: 'left' }}>
                      <th style={{ padding: '12px 8px', fontWeight: 600 }}>ID</th>
                      <th style={{ padding: '12px 8px', fontWeight: 600 }}>Item</th>
                      <th style={{ padding: '12px 8px', fontWeight: 600 }}>Scheduled Date</th>
                      <th style={{ padding: '12px 8px', fontWeight: 600 }}>Status</th>
                      <th style={{ padding: '12px 8px', fontWeight: 600 }}>Cost</th>
                      <th style={{ padding: '12px 8px', fontWeight: 600 }}>Priority</th>
                      <th style={{ padding: '12px 8px', fontWeight: 600 }}>Notes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredScheduleData.filter(s => s.type === 'Equipment').map(item => (
                      <tr key={item.id} style={{ borderBottom: '1px solid #f3f4f6' }}>
                        <td style={{ padding: '12px 8px', fontWeight: 500 }}>{item.id}</td>
                        <td style={{ padding: '12px 8px' }}>{item.item_name}</td>
                        <td style={{ padding: '12px 8px' }}>{formatDate(item.scheduled_date)}</td>
                        <td style={{ padding: '12px 8px' }}>
                          <span style={{
                            padding: '4px 8px',
                            borderRadius: '4px',
                            fontSize: '11px',
                            fontWeight: 600,
                            backgroundColor: item.status === 'Completed' ? '#d1fae5' : item.status === 'Ordered' ? '#dbeafe' : '#fef3c7',
                            color: item.status === 'Completed' ? '#065f46' : item.status === 'Ordered' ? '#1e40af' : '#92400e'
                          }}>
                            {item.status}
                          </span>
                        </td>
                        <td style={{ padding: '12px 8px' }}>${item.cost?.toLocaleString()}</td>
                        <td style={{ padding: '12px 8px' }}>
                          <span style={{
                            padding: '4px 8px',
                            borderRadius: '4px',
                            fontSize: '11px',
                            fontWeight: 600,
                            backgroundColor: item.priority === 'High' ? '#fee2e2' : '#fed7aa',
                            color: item.priority === 'High' ? '#991b1b' : '#92400e'
                          }}>
                            {item.priority}
                          </span>
                        </td>
                        <td style={{ padding: '12px 8px', fontSize: '12px', color: '#6b7280' }}>{item.notes}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Spare Parts Purchase Schedule */}
            <div style={{ marginBottom: '24px' }}>
              <h3 style={{ fontSize: '16px', fontWeight: 600, marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Wrench size={20} style={{ color: '#10b981' }} />
                Spare Parts Purchase Schedule
              </h3>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', fontSize: '13px', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr style={{ borderBottom: '2px solid #e5e7eb', textAlign: 'left' }}>
                      <th style={{ padding: '12px 8px', fontWeight: 600 }}>ID</th>
                      <th style={{ padding: '12px 8px', fontWeight: 600 }}>Item</th>
                      <th style={{ padding: '12px 8px', fontWeight: 600 }}>Scheduled Date</th>
                      <th style={{ padding: '12px 8px', fontWeight: 600 }}>Status</th>
                      <th style={{ padding: '12px 8px', fontWeight: 600 }}>Cost</th>
                      <th style={{ padding: '12px 8px', fontWeight: 600 }}>Priority</th>
                      <th style={{ padding: '12px 8px', fontWeight: 600 }}>Notes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredScheduleData.filter(s => s.type === 'Spare Part').map(item => (
                      <tr key={item.id} style={{ borderBottom: '1px solid #f3f4f6' }}>
                        <td style={{ padding: '12px 8px', fontWeight: 500 }}>{item.id}</td>
                        <td style={{ padding: '12px 8px' }}>{item.item_name}</td>
                        <td style={{ padding: '12px 8px' }}>{formatDate(item.scheduled_date)}</td>
                        <td style={{ padding: '12px 8px' }}>
                          <span style={{
                            padding: '4px 8px',
                            borderRadius: '4px',
                            fontSize: '11px',
                            fontWeight: 600,
                            backgroundColor: item.status === 'Completed' ? '#d1fae5' : '#fef3c7',
                            color: item.status === 'Completed' ? '#065f46' : '#92400e'
                          }}>
                            {item.status}
                          </span>
                        </td>
                        <td style={{ padding: '12px 8px' }}>${item.cost?.toLocaleString()}</td>
                        <td style={{ padding: '12px 8px' }}>
                          <span style={{
                            padding: '4px 8px',
                            borderRadius: '4px',
                            fontSize: '11px',
                            fontWeight: 600,
                            backgroundColor: item.priority === 'High' ? '#fee2e2' : '#fed7aa',
                            color: item.priority === 'High' ? '#991b1b' : '#92400e'
                          }}>
                            {item.priority}
                          </span>
                        </td>
                        <td style={{ padding: '12px 8px', fontSize: '12px', color: '#6b7280' }}>{item.notes}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Consumables Purchase Schedule */}
            <div style={{ marginBottom: '24px' }}>
              <h3 style={{ fontSize: '16px', fontWeight: 600, marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <ShoppingCart size={20} style={{ color: '#f59e0b' }} />
                Consumables Purchase Schedule
              </h3>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', fontSize: '13px', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr style={{ borderBottom: '2px solid #e5e7eb', textAlign: 'left' }}>
                      <th style={{ padding: '12px 8px', fontWeight: 600 }}>ID</th>
                      <th style={{ padding: '12px 8px', fontWeight: 600 }}>Item</th>
                      <th style={{ padding: '12px 8px', fontWeight: 600 }}>Scheduled Date</th>
                      <th style={{ padding: '12px 8px', fontWeight: 600 }}>Status</th>
                      <th style={{ padding: '12px 8px', fontWeight: 600 }}>Cost</th>
                      <th style={{ padding: '12px 8px', fontWeight: 600 }}>Priority</th>
                      <th style={{ padding: '12px 8px', fontWeight: 600 }}>Notes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredScheduleData.filter(s => s.type === 'Consumable').slice(0, 10).map(item => (
                      <tr key={item.id} style={{ borderBottom: '1px solid #f3f4f6' }}>
                        <td style={{ padding: '12px 8px', fontWeight: 500 }}>{item.id}</td>
                        <td style={{ padding: '12px 8px' }}>{item.item_name}</td>
                        <td style={{ padding: '12px 8px' }}>{formatDate(item.scheduled_date)}</td>
                        <td style={{ padding: '12px 8px' }}>
                          <span style={{
                            padding: '4px 8px',
                            borderRadius: '4px',
                            fontSize: '11px',
                            fontWeight: 600,
                            backgroundColor: item.status === 'Completed' ? '#d1fae5' : '#fef3c7',
                            color: item.status === 'Completed' ? '#065f46' : '#92400e'
                          }}>
                            {item.status}
                          </span>
                        </td>
                        <td style={{ padding: '12px 8px' }}>${item.cost?.toLocaleString()}</td>
                        <td style={{ padding: '12px 8px' }}>
                          <span style={{
                            padding: '4px 8px',
                            borderRadius: '4px',
                            fontSize: '11px',
                            fontWeight: 600,
                            backgroundColor: '#dbeafe',
                            color: '#1e40af'
                          }}>
                            {item.priority}
                          </span>
                        </td>
                        <td style={{ padding: '12px 8px', fontSize: '12px', color: '#6b7280' }}>{item.notes}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Calibration Schedule */}
            <div style={{ marginBottom: '24px' }}>
              <h3 style={{ fontSize: '16px', fontWeight: 600, marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Zap size={20} style={{ color: '#8b5cf6' }} />
                Calibration Schedule
              </h3>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', fontSize: '13px', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr style={{ borderBottom: '2px solid #e5e7eb', textAlign: 'left' }}>
                      <th style={{ padding: '12px 8px', fontWeight: 600 }}>ID</th>
                      <th style={{ padding: '12px 8px', fontWeight: 600 }}>Item</th>
                      <th style={{ padding: '12px 8px', fontWeight: 600 }}>Scheduled Date</th>
                      <th style={{ padding: '12px 8px', fontWeight: 600 }}>Status</th>
                      <th style={{ padding: '12px 8px', fontWeight: 600 }}>Priority</th>
                      <th style={{ padding: '12px 8px', fontWeight: 600 }}>Notes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredScheduleData.filter(s => s.type === 'Calibration').map(item => (
                      <tr key={item.id} style={{ borderBottom: '1px solid #f3f4f6' }}>
                        <td style={{ padding: '12px 8px', fontWeight: 500 }}>{item.id}</td>
                        <td style={{ padding: '12px 8px' }}>{item.item_name}</td>
                        <td style={{ padding: '12px 8px' }}>{formatDate(item.scheduled_date)}</td>
                        <td style={{ padding: '12px 8px' }}>
                          <span style={{
                            padding: '4px 8px',
                            borderRadius: '4px',
                            fontSize: '11px',
                            fontWeight: 600,
                            backgroundColor: '#fef3c7',
                            color: '#92400e'
                          }}>
                            {item.status}
                          </span>
                        </td>
                        <td style={{ padding: '12px 8px' }}>
                          <span style={{
                            padding: '4px 8px',
                            borderRadius: '4px',
                            fontSize: '11px',
                            fontWeight: 600,
                            backgroundColor: '#fee2e2',
                            color: '#991b1b'
                          }}>
                            {item.priority}
                          </span>
                        </td>
                        <td style={{ padding: '12px 8px', fontSize: '12px', color: '#6b7280' }}>{item.notes}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Maintenance Schedule */}
            <div>
              <h3 style={{ fontSize: '16px', fontWeight: 600, marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Clock size={20} style={{ color: '#ef4444' }} />
                Maintenance Schedule
              </h3>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', fontSize: '13px', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr style={{ borderBottom: '2px solid #e5e7eb', textAlign: 'left' }}>
                      <th style={{ padding: '12px 8px', fontWeight: 600 }}>ID</th>
                      <th style={{ padding: '12px 8px', fontWeight: 600 }}>Item</th>
                      <th style={{ padding: '12px 8px', fontWeight: 600 }}>Scheduled Date</th>
                      <th style={{ padding: '12px 8px', fontWeight: 600 }}>Status</th>
                      <th style={{ padding: '12px 8px', fontWeight: 600 }}>Priority</th>
                      <th style={{ padding: '12px 8px', fontWeight: 600 }}>Notes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredScheduleData.filter(s => s.type === 'Maintenance').map(item => (
                      <tr key={item.id} style={{ borderBottom: '1px solid #f3f4f6' }}>
                        <td style={{ padding: '12px 8px', fontWeight: 500 }}>{item.id}</td>
                        <td style={{ padding: '12px 8px' }}>{item.item_name}</td>
                        <td style={{ padding: '12px 8px' }}>{formatDate(item.scheduled_date)}</td>
                        <td style={{ padding: '12px 8px' }}>
                          <span style={{
                            padding: '4px 8px',
                            borderRadius: '4px',
                            fontSize: '11px',
                            fontWeight: 600,
                            backgroundColor: '#fef3c7',
                            color: '#92400e'
                          }}>
                            {item.status}
                          </span>
                        </td>
                        <td style={{ padding: '12px 8px' }}>
                          <span style={{
                            padding: '4px 8px',
                            borderRadius: '4px',
                            fontSize: '11px',
                            fontWeight: 600,
                            backgroundColor: item.priority === 'High' ? '#fee2e2' : '#fed7aa',
                            color: item.priority === 'High' ? '#991b1b' : '#92400e'
                          }}>
                            {item.priority}
                          </span>
                        </td>
                        <td style={{ padding: '12px 8px', fontSize: '12px', color: '#6b7280' }}>{item.notes}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Reports Tab - NEW */}
      {activeTab === 'reports' && (
        <div style={{ backgroundColor: 'white', borderRadius: '12px', padding: '24px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
          <h2 style={{ fontSize: '18px', fontWeight: 600, marginBottom: '24px' }}>Reports & Analytics</h2>
          
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '20px' }}>
            
            {/* 1. Qualification Status Report */}
            <button
              onClick={() => {
                setModalType('qualificationStatusReport');
                setShowModal(true);
              }}
              style={{
                padding: '32px 24px',
                backgroundColor: 'white',
                border: '2px solid #e5e7eb',
                borderRadius: '12px',
                cursor: 'pointer',
                textAlign: 'center',
                transition: 'all 0.2s',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '16px',
                boxShadow: '0 1px 3px rgba(0,0,0,0.05)'
              }}
              onMouseOver={(e) => {
                e.currentTarget.style.borderColor = '#6366f1';
                e.currentTarget.style.transform = 'translateY(-4px)';
                e.currentTarget.style.boxShadow = '0 8px 16px rgba(99,102,241,0.15)';
              }}
              onMouseOut={(e) => {
                e.currentTarget.style.borderColor = '#e5e7eb';
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.boxShadow = '0 1px 3px rgba(0,0,0,0.05)';
              }}
            >
              <BarChart3 size={56} style={{ color: '#6366f1' }} />
              <div style={{ fontWeight: 600, fontSize: '16px', color: '#111827' }}>Qualification Status Report</div>
              <div style={{ fontSize: '13px', color: '#6b7280' }}>Click to generate</div>
            </button>

            {/* 2. Maintenance History Report */}
            <button
              onClick={() => {
                setModalType('maintenanceReport');
                setShowModal(true);
              }}
              style={{
                padding: '32px 24px',
                backgroundColor: 'white',
                border: '2px solid #e5e7eb',
                borderRadius: '12px',
                cursor: 'pointer',
                textAlign: 'center',
                transition: 'all 0.2s',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '16px',
                boxShadow: '0 1px 3px rgba(0,0,0,0.05)'
              }}
              onMouseOver={(e) => {
                e.currentTarget.style.borderColor = '#10b981';
                e.currentTarget.style.transform = 'translateY(-4px)';
                e.currentTarget.style.boxShadow = '0 8px 16px rgba(16,185,129,0.15)';
              }}
              onMouseOut={(e) => {
                e.currentTarget.style.borderColor = '#e5e7eb';
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.boxShadow = '0 1px 3px rgba(0,0,0,0.05)';
              }}
            >
              <Wrench size={56} style={{ color: '#10b981' }} />
              <div style={{ fontWeight: 600, fontSize: '16px', color: '#111827' }}>Maintenance History Report</div>
              <div style={{ fontSize: '13px', color: '#6b7280' }}>Click to generate</div>
            </button>

            {/* 3. Spare Parts Inventory */}
            <button
              onClick={() => {
                setModalType('sparePartsInventory');
                setShowModal(true);
              }}
              style={{
                padding: '32px 24px',
                backgroundColor: 'white',
                border: '2px solid #e5e7eb',
                borderRadius: '12px',
                cursor: 'pointer',
                textAlign: 'center',
                transition: 'all 0.2s',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '16px',
                boxShadow: '0 1px 3px rgba(0,0,0,0.05)'
              }}
              onMouseOver={(e) => {
                e.currentTarget.style.borderColor = '#8b5cf6';
                e.currentTarget.style.transform = 'translateY(-4px)';
                e.currentTarget.style.boxShadow = '0 8px 16px rgba(139,92,246,0.15)';
              }}
              onMouseOut={(e) => {
                e.currentTarget.style.borderColor = '#e5e7eb';
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.boxShadow = '0 1px 3px rgba(0,0,0,0.05)';
              }}
            >
              <Settings size={56} style={{ color: '#8b5cf6' }} />
              <div style={{ fontWeight: 600, fontSize: '16px', color: '#111827' }}>Spare Parts Inventory</div>
              <div style={{ fontSize: '13px', color: '#6b7280' }}>Click to generate</div>
            </button>

            {/* 4. Consumables Expiry Report */}
            <button
              onClick={() => {
                setModalType('consumablesExpiryReport');
                setShowModal(true);
              }}
              style={{
                padding: '32px 24px',
                backgroundColor: 'white',
                border: '2px solid #e5e7eb',
                borderRadius: '12px',
                cursor: 'pointer',
                textAlign: 'center',
                transition: 'all 0.2s',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '16px',
                boxShadow: '0 1px 3px rgba(0,0,0,0.05)'
              }}
              onMouseOver={(e) => {
                e.currentTarget.style.borderColor = '#10b981';
                e.currentTarget.style.transform = 'translateY(-4px)';
                e.currentTarget.style.boxShadow = '0 8px 16px rgba(16,185,129,0.15)';
              }}
              onMouseOut={(e) => {
                e.currentTarget.style.borderColor = '#e5e7eb';
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.boxShadow = '0 1px 3px rgba(0,0,0,0.05)';
              }}
            >
              <Thermometer size={56} style={{ color: '#10b981' }} />
              <div style={{ fontWeight: 600, fontSize: '16px', color: '#111827' }}>Consumables Expiry Report</div>
              <div style={{ fontSize: '13px', color: '#6b7280' }}>Click to generate</div>
            </button>

            {/* 5. Performance Analytics */}
            <button
              onClick={() => {
                setModalType('performanceAnalytics');
                setShowModal(true);
              }}
              style={{
                padding: '32px 24px',
                backgroundColor: 'white',
                border: '2px solid #e5e7eb',
                borderRadius: '12px',
                cursor: 'pointer',
                textAlign: 'center',
                transition: 'all 0.2s',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '16px',
                boxShadow: '0 1px 3px rgba(0,0,0,0.05)'
              }}
              onMouseOver={(e) => {
                e.currentTarget.style.borderColor = '#8b5cf6';
                e.currentTarget.style.transform = 'translateY(-4px)';
                e.currentTarget.style.boxShadow = '0 8px 16px rgba(139,92,246,0.15)';
              }}
              onMouseOut={(e) => {
                e.currentTarget.style.borderColor = '#e5e7eb';
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.boxShadow = '0 1px 3px rgba(0,0,0,0.05)';
              }}
            >
              <TrendingUp size={56} style={{ color: '#8b5cf6' }} />
              <div style={{ fontWeight: 600, fontSize: '16px', color: '#111827' }}>Performance Analytics</div>
              <div style={{ fontSize: '13px', color: '#6b7280' }}>Click to generate</div>
            </button>

            {/* 6. Compliance Summary */}
            <button
              onClick={() => {
                setModalType('complianceSummary');
                setShowModal(true);
              }}
              style={{
                padding: '32px 24px',
                backgroundColor: 'white',
                border: '2px solid #e5e7eb',
                borderRadius: '12px',
                cursor: 'pointer',
                textAlign: 'center',
                transition: 'all 0.2s',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '16px',
                boxShadow: '0 1px 3px rgba(0,0,0,0.05)'
              }}
              onMouseOver={(e) => {
                e.currentTarget.style.borderColor = '#10b981';
                e.currentTarget.style.transform = 'translateY(-4px)';
                e.currentTarget.style.boxShadow = '0 8px 16px rgba(16,185,129,0.15)';
              }}
              onMouseOut={(e) => {
                e.currentTarget.style.borderColor = '#e5e7eb';
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.boxShadow = '0 1px 3px rgba(0,0,0,0.05)';
              }}
            >
              <CheckCircle size={56} style={{ color: '#10b981' }} />
              <div style={{ fontWeight: 600, fontSize: '16px', color: '#111827' }}>Compliance Summary</div>
              <div style={{ fontSize: '13px', color: '#6b7280' }}>Click to generate</div>
            </button>

            {/* 7. Risk Assessment Report */}
            <button
              onClick={() => {
                setModalType('riskAssessmentReport');
                setShowModal(true);
              }}
              style={{
                padding: '32px 24px',
                backgroundColor: 'white',
                border: '2px solid #e5e7eb',
                borderRadius: '12px',
                cursor: 'pointer',
                textAlign: 'center',
                transition: 'all 0.2s',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '16px',
                boxShadow: '0 1px 3px rgba(0,0,0,0.05)'
              }}
              onMouseOver={(e) => {
                e.currentTarget.style.borderColor = '#f59e0b';
                e.currentTarget.style.transform = 'translateY(-4px)';
                e.currentTarget.style.boxShadow = '0 8px 16px rgba(245,158,11,0.15)';
              }}
              onMouseOut={(e) => {
                e.currentTarget.style.borderColor = '#e5e7eb';
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.boxShadow = '0 1px 3px rgba(0,0,0,0.05)';
              }}
            >
              <AlertTriangle size={56} style={{ color: '#f59e0b' }} />
              <div style={{ fontWeight: 600, fontSize: '16px', color: '#111827' }}>Risk Assessment Report</div>
              <div style={{ fontSize: '13px', color: '#6b7280' }}>Click to generate</div>
            </button>

            {/* 8. Annual Summary Report */}
            <button
              onClick={() => {
                setModalType('annualSummaryReport');
                setShowModal(true);
              }}
              style={{
                padding: '32px 24px',
                backgroundColor: 'white',
                border: '2px solid #e5e7eb',
                borderRadius: '12px',
                cursor: 'pointer',
                textAlign: 'center',
                transition: 'all 0.2s',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '16px',
                boxShadow: '0 1px 3px rgba(0,0,0,0.05)'
              }}
              onMouseOver={(e) => {
                e.currentTarget.style.borderColor = '#6366f1';
                e.currentTarget.style.transform = 'translateY(-4px)';
                e.currentTarget.style.boxShadow = '0 8px 16px rgba(99,102,241,0.15)';
              }}
              onMouseOut={(e) => {
                e.currentTarget.style.borderColor = '#e5e7eb';
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.boxShadow = '0 1px 3px rgba(0,0,0,0.05)';
              }}
            >
              <Calendar size={56} style={{ color: '#6366f1' }} />
              <div style={{ fontWeight: 600, fontSize: '16px', color: '#111827' }}>Annual Summary Report</div>
              <div style={{ fontSize: '13px', color: '#6b7280' }}>Click to generate</div>
            </button>

            {/* 9. Custom Report Builder */}
            <button
              onClick={() => {
                setModalType('customReportBuilder');
                setShowModal(true);
              }}
              style={{
                padding: '32px 24px',
                backgroundColor: 'white',
                border: '2px solid #e5e7eb',
                borderRadius: '12px',
                cursor: 'pointer',
                textAlign: 'center',
                transition: 'all 0.2s',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '16px',
                boxShadow: '0 1px 3px rgba(0,0,0,0.05)'
              }}
              onMouseOver={(e) => {
                e.currentTarget.style.borderColor = '#8b5cf6';
                e.currentTarget.style.transform = 'translateY(-4px)';
                e.currentTarget.style.boxShadow = '0 8px 16px rgba(139,92,246,0.15)';
              }}
              onMouseOut={(e) => {
                e.currentTarget.style.borderColor = '#e5e7eb';
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.boxShadow = '0 1px 3px rgba(0,0,0,0.05)';
              }}
            >
              <Settings size={56} style={{ color: '#8b5cf6' }} />
              <div style={{ fontWeight: 600, fontSize: '16px', color: '#111827' }}>Custom Report Builder</div>
              <div style={{ fontSize: '13px', color: '#6b7280' }}>Click to generate</div>
            </button>

          </div>
        </div>
      )}

      {/* Modal System - Keep all existing modals */}
      {showModal && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0,0,0,0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000
        }}>
          <div style={{
            backgroundColor: 'white',
            borderRadius: '12px',
            padding: '24px',
            maxWidth: '700px',
            width: '90%',
            maxHeight: '90vh',
            overflowY: 'auto',
            boxShadow: '0 10px 25px rgba(0,0,0,0.2)'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h2 style={{ fontSize: '20px', fontWeight: 600 }}>
                {modalType === 'addEquipment' && 'Add New Equipment'}
                {modalType === 'scheduleMaintenance' && 'Schedule Maintenance'}
                {modalType === 'scheduleNewMaintenance' && 'Schedule New Maintenance'}
                {modalType === 'orderSpareParts' && 'Order Spare Parts'}
                {modalType === 'reorderConsumable' && 'Reorder Consumable'}
                {modalType === 'calibrate' && 'Schedule Calibration'}
                {modalType === 'viewHistory' && 'Service History'}
                {modalType === 'maintenanceReport' && 'Maintenance Report'}
                {modalType === 'qualificationStatusReport' && 'Qualification Status Report'}
                {modalType === 'sparePartsInventory' && 'Spare Parts Inventory Report'}
                {modalType === 'consumablesExpiryReport' && 'Consumables Expiry Report'}
                {modalType === 'performanceAnalytics' && 'Performance Analytics Report'}
                {modalType === 'complianceSummary' && 'Compliance Summary'}
                {modalType === 'riskAssessmentReport' && 'Risk Assessment Report'}
                {modalType === 'annualSummaryReport' && 'Annual Summary Report'}
                {modalType === 'customReportBuilder' && 'Custom Report Builder'}
                {modalType === 'auditTrail' && 'Audit Trail'}
              </h2>
              <button onClick={() => setShowModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '24px' }}>
                ×
              </button>
            </div>

            {/* Add Equipment Form */}
            {modalType === 'addEquipment' && (
              <form onSubmit={handleSubmitNewEquipment}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                  <div>
                    <label style={{ display: 'block', marginBottom: '4px', fontSize: '14px', fontWeight: 500 }}>Equipment ID *</label>
                    <input
                      type="text"
                      required
                      value={newEquipmentForm.equipment_id || ''}
                      onChange={(e) => setNewEquipmentForm(prev => ({ ...prev, equipment_id: e.target.value }))}
                      style={{ width: '100%', padding: '8px', border: '1px solid #e5e7eb', borderRadius: '4px' }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', marginBottom: '4px', fontSize: '14px', fontWeight: 500 }}>Equipment Type *</label>
                    <input
                      type="text"
                      required
                      value={newEquipmentForm.equipment_type || ''}
                      onChange={(e) => setNewEquipmentForm(prev => ({ ...prev, equipment_type: e.target.value }))}
                      style={{ width: '100%', padding: '8px', border: '1px solid #e5e7eb', borderRadius: '4px' }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', marginBottom: '4px', fontSize: '14px', fontWeight: 500 }}>Manufacturer *</label>
                    <input
                      type="text"
                      required
                      value={newEquipmentForm.manufacturer || ''}
                      onChange={(e) => setNewEquipmentForm(prev => ({ ...prev, manufacturer: e.target.value }))}
                      style={{ width: '100%', padding: '8px', border: '1px solid #e5e7eb', borderRadius: '4px' }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', marginBottom: '4px', fontSize: '14px', fontWeight: 500 }}>Model *</label>
                    <input
                      type="text"
                      required
                      value={newEquipmentForm.model || ''}
                      onChange={(e) => setNewEquipmentForm(prev => ({ ...prev, model: e.target.value }))}
                      style={{ width: '100%', padding: '8px', border: '1px solid #e5e7eb', borderRadius: '4px' }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', marginBottom: '4px', fontSize: '14px', fontWeight: 500 }}>Serial Number</label>
                    <input
                      type="text"
                      value={newEquipmentForm.serial_number || ''}
                      onChange={(e) => setNewEquipmentForm(prev => ({ ...prev, serial_number: e.target.value }))}
                      style={{ width: '100%', padding: '8px', border: '1px solid #e5e7eb', borderRadius: '4px' }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', marginBottom: '4px', fontSize: '14px', fontWeight: 500 }}>Installation Date *</label>
                    <input
                      type="date"
                      required
                      value={newEquipmentForm.installation_date || ''}
                      onChange={(e) => setNewEquipmentForm(prev => ({ ...prev, installation_date: e.target.value }))}
                      style={{ width: '100%', padding: '8px', border: '1px solid #e5e7eb', borderRadius: '4px' }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', marginBottom: '4px', fontSize: '14px', fontWeight: 500 }}>Warranty Expiry Date</label>
                    <input
                      type="date"
                      value={newEquipmentForm.warranty_expiry || ''}
                      onChange={(e) => setNewEquipmentForm(prev => ({ ...prev, warranty_expiry: e.target.value }))}
                      style={{ width: '100%', padding: '8px', border: '1px solid #e5e7eb', borderRadius: '4px' }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', marginBottom: '4px', fontSize: '14px', fontWeight: 500 }}>Department *</label>
                    <select
                      required
                      value={newEquipmentForm.department || ''}
                      onChange={(e) => setNewEquipmentForm(prev => ({ ...prev, department: e.target.value }))}
                      style={{ width: '100%', padding: '8px', border: '1px solid #e5e7eb', borderRadius: '4px' }}
                    >
                      <option value="">Select Department</option>
                      <option value="QC">QC</option>
                      <option value="Manufacturing">Manufacturing</option>
                      <option value="Utilities">Utilities</option>
                      <option value="R&D">R&D</option>
                    </select>
                  </div>
                </div>
                <button type="submit" style={{
                  marginTop: '20px',
                  padding: '10px 20px',
                  backgroundColor: '#6366f1',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  fontWeight: 500,
                  width: '100%'
                }}>
                  Add Equipment
                </button>
              </form>
            )}

            {/* Schedule Maintenance Form */}
            {(modalType === 'scheduleMaintenance' || modalType === 'scheduleNewMaintenance') && (
              <form onSubmit={handleSubmitMaintenance}>
                {modalType === 'scheduleNewMaintenance' && (
                  <div style={{ marginBottom: '16px' }}>
                    <label style={{ display: 'block', marginBottom: '4px', fontSize: '14px', fontWeight: 500 }}>Equipment ID *</label>
                    <select
                      required
                      value={maintenanceForm.equipment_id || ''}
                      onChange={(e) => setMaintenanceForm(prev => ({ ...prev, equipment_id: e.target.value }))}
                      style={{ width: '100%', padding: '8px', border: '1px solid #e5e7eb', borderRadius: '4px' }}
                    >
                      <option value="">Select Equipment</option>
                      {equipment.map(eq => (
                        <option key={eq.equipment_id} value={eq.equipment_id}>{eq.equipment_id} - {eq.equipment_type}</option>
                      ))}
                    </select>
                  </div>
                )}
                <div style={{ marginBottom: '16px' }}>
                  <label style={{ display: 'block', marginBottom: '4px', fontSize: '14px', fontWeight: 500 }}>Maintenance Type *</label>
                  <select
                    required
                    value={maintenanceForm.maintenance_type || ''}
                    onChange={(e) => setMaintenanceForm(prev => ({ ...prev, maintenance_type: e.target.value }))}
                    style={{ width: '100%', padding: '8px', border: '1px solid #e5e7eb', borderRadius: '4px' }}
                  >
                    <option value="Preventive">Preventive</option>
                    <option value="Corrective">Corrective</option>
                    <option value="Emergency">Emergency</option>
                    <option value="Calibration">Calibration</option>
                  </select>
                </div>
                <div style={{ marginBottom: '16px' }}>
                  <label style={{ display: 'block', marginBottom: '4px', fontSize: '14px', fontWeight: 500 }}>Scheduled Date *</label>
                  <input
                    type="date"
                    required
                    value={maintenanceForm.scheduled_date || ''}
                    onChange={(e) => setMaintenanceForm(prev => ({ ...prev, scheduled_date: e.target.value }))}
                    style={{ width: '100%', padding: '8px', border: '1px solid #e5e7eb', borderRadius: '4px' }}
                  />
                </div>
                <div style={{ marginBottom: '16px' }}>
                  <label style={{ display: 'block', marginBottom: '4px', fontSize: '14px', fontWeight: 500 }}>Frequency *</label>
                  <select
                    required
                    value={maintenanceForm.frequency || ''}
                    onChange={(e) => setMaintenanceForm(prev => ({ ...prev, frequency: e.target.value }))}
                    style={{ width: '100%', padding: '8px', border: '1px solid #e5e7eb', borderRadius: '4px' }}
                  >
                    <option value="Monthly">Monthly</option>
                    <option value="Quarterly">Quarterly</option>
                    <option value="Semi-Annual">Semi-Annual</option>
                    <option value="Annual">Annual</option>
                    <option value="One-Time">One-Time</option>
                  </select>
                </div>
                <div style={{ marginBottom: '16px' }}>
                  <label style={{ display: 'block', marginBottom: '4px', fontSize: '14px', fontWeight: 500 }}>Assigned To *</label>
                  <input
                    type="text"
                    required
                    value={maintenanceForm.assigned_to || ''}
                    onChange={(e) => setMaintenanceForm(prev => ({ ...prev, assigned_to: e.target.value }))}
                    style={{ width: '100%', padding: '8px', border: '1px solid #e5e7eb', borderRadius: '4px' }}
                  />
                </div>
                <div style={{ marginBottom: '16px' }}>
                  <label style={{ display: 'block', marginBottom: '4px', fontSize: '14px', fontWeight: 500 }}>Description</label>
                  <textarea
                    value={maintenanceForm.description || ''}
                    onChange={(e) => setMaintenanceForm(prev => ({ ...prev, description: e.target.value }))}
                    rows={3}
                    style={{ width: '100%', padding: '8px', border: '1px solid #e5e7eb', borderRadius: '4px' }}
                  />
                </div>
                <button type="submit" style={{
                  padding: '10px 20px',
                  backgroundColor: '#6366f1',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  fontWeight: 500,
                  width: '100%'
                }}>
                  Schedule Maintenance
                </button>
              </form>
            )}

            {/* Order Form */}
            {(modalType === 'orderSpareParts' || modalType === 'reorderConsumable') && (
              <form onSubmit={handleSubmitOrder}>
                <div style={{ marginBottom: '16px' }}>
                  <label style={{ display: 'block', marginBottom: '4px', fontSize: '14px', fontWeight: 500 }}>Item Name *</label>
                  <input
                    type="text"
                    required
                    value={orderForm.item_name || ''}
                    onChange={(e) => setOrderForm(prev => ({ ...prev, item_name: e.target.value }))}
                    style={{ width: '100%', padding: '8px', border: '1px solid #e5e7eb', borderRadius: '4px' }}
                  />
                </div>
                <div style={{ marginBottom: '16px' }}>
                  <label style={{ display: 'block', marginBottom: '4px', fontSize: '14px', fontWeight: 500 }}>Quantity *</label>
                  <input
                    type="number"
                    required
                    value={orderForm.quantity || 0}
                    onChange={(e) => setOrderForm(prev => ({ ...prev, quantity: parseInt(e.target.value) }))}
                    style={{ width: '100%', padding: '8px', border: '1px solid #e5e7eb', borderRadius: '4px' }}
                  />
                </div>
                <div style={{ marginBottom: '16px' }}>
                  <label style={{ display: 'block', marginBottom: '4px', fontSize: '14px', fontWeight: 500 }}>Supplier *</label>
                  <input
                    type="text"
                    required
                    value={orderForm.supplier || ''}
                    onChange={(e) => setOrderForm(prev => ({ ...prev, supplier: e.target.value }))}
                    style={{ width: '100%', padding: '8px', border: '1px solid #e5e7eb', borderRadius: '4px' }}
                  />
                </div>
                <div style={{ marginBottom: '16px' }}>
                  <label style={{ display: 'block', marginBottom: '4px', fontSize: '14px', fontWeight: 500 }}>Urgency *</label>
                  <select
                    required
                    value={orderForm.urgency || 'Normal'}
                    onChange={(e) => setOrderForm(prev => ({ ...prev, urgency: e.target.value as any }))}
                    style={{ width: '100%', padding: '8px', border: '1px solid #e5e7eb', borderRadius: '4px' }}
                  >
                    <option value="Normal">Normal</option>
                    <option value="Urgent">Urgent</option>
                    <option value="Emergency">Emergency</option>
                  </select>
                </div>
                <div style={{ marginBottom: '16px' }}>
                  <label style={{ display: 'block', marginBottom: '4px', fontSize: '14px', fontWeight: 500 }}>Expected Delivery *</label>
                  <input
                    type="date"
                    required
                    value={orderForm.expected_delivery || ''}
                    onChange={(e) => setOrderForm(prev => ({ ...prev, expected_delivery: e.target.value }))}
                    style={{ width: '100%', padding: '8px', border: '1px solid #e5e7eb', borderRadius: '4px' }}
                  />
                </div>
                <div style={{ marginBottom: '16px' }}>
                  <label style={{ display: 'block', marginBottom: '4px', fontSize: '14px', fontWeight: 500 }}>Cost Estimate *</label>
                  <input
                    type="number"
                    required
                    step="0.01"
                    value={orderForm.cost_estimate || 0}
                    onChange={(e) => setOrderForm(prev => ({ ...prev, cost_estimate: parseFloat(e.target.value) }))}
                    style={{ width: '100%', padding: '8px', border: '1px solid #e5e7eb', borderRadius: '4px' }}
                  />
                </div>
                <button type="submit" style={{
                  padding: '10px 20px',
                  backgroundColor: '#6366f1',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  fontWeight: 500,
                  width: '100%'
                }}>
                  Submit Order
                </button>
              </form>
            )}

            {/* Calibration Form */}
            {modalType === 'calibrate' && (
              <form onSubmit={handleSubmitCalibration}>
                <div style={{ marginBottom: '16px' }}>
                  <label style={{ display: 'block', marginBottom: '4px', fontSize: '14px', fontWeight: 500 }}>Calibration Date *</label>
                  <input
                    type="date"
                    required
                    value={calibrationForm.calibration_date || ''}
                    onChange={(e) => setCalibrationForm(prev => ({ ...prev, calibration_date: e.target.value }))}
                    style={{ width: '100%', padding: '8px', border: '1px solid #e5e7eb', borderRadius: '4px' }}
                  />
                </div>
                <div style={{ marginBottom: '16px' }}>
                  <label style={{ display: 'block', marginBottom: '4px', fontSize: '14px', fontWeight: 500 }}>Calibration Type *</label>
                  <select
                    required
                    value={calibrationForm.calibration_type || ''}
                    onChange={(e) => setCalibrationForm(prev => ({ ...prev, calibration_type: e.target.value }))}
                    style={{ width: '100%', padding: '8px', border: '1px solid #e5e7eb', borderRadius: '4px' }}
                  >
                    <option value="Routine Calibration">Routine Calibration</option>
                    <option value="Performance Verification">Performance Verification</option>
                    <option value="Multi-Point Calibration">Multi-Point Calibration</option>
                    <option value="Temperature Mapping">Temperature Mapping</option>
                  </select>
                </div>
                <div style={{ marginBottom: '16px' }}>
                  <label style={{ display: 'block', marginBottom: '4px', fontSize: '14px', fontWeight: 500 }}>Reference Standard *</label>
                  <input
                    type="text"
                    required
                    value={calibrationForm.reference_standard || ''}
                    onChange={(e) => setCalibrationForm(prev => ({ ...prev, reference_standard: e.target.value }))}
                    style={{ width: '100%', padding: '8px', border: '1px solid #e5e7eb', borderRadius: '4px' }}
                  />
                </div>
                <div style={{ marginBottom: '16px' }}>
                  <label style={{ display: 'block', marginBottom: '4px', fontSize: '14px', fontWeight: 500 }}>Certificate Number</label>
                  <input
                    type="text"
                    value={calibrationForm.certificate_number || ''}
                    onChange={(e) => setCalibrationForm(prev => ({ ...prev, certificate_number: e.target.value }))}
                    style={{ width: '100%', padding: '8px', border: '1px solid #e5e7eb', borderRadius: '4px' }}
                  />
                </div>
                <div style={{ marginBottom: '16px' }}>
                  <label style={{ display: 'block', marginBottom: '4px', fontSize: '14px', fontWeight: 500 }}>Next Calibration Due</label>
                  <input
                    type="date"
                    value={calibrationForm.next_calibration_due || ''}
                    onChange={(e) => setCalibrationForm(prev => ({ ...prev, next_calibration_due: e.target.value }))}
                    style={{ width: '100%', padding: '8px', border: '1px solid #e5e7eb', borderRadius: '4px' }}
                  />
                </div>
                <button type="submit" style={{
                  padding: '10px 20px',
                  backgroundColor: '#6366f1',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  fontWeight: 500,
                  width: '100%'
                }}>
                  Schedule Calibration
                </button>
              </form>
            )}

            {/* View History Modal */}
            {modalType === 'viewHistory' && selectedEquipment && (
              <div>
                <h3 style={{ marginBottom: '12px', fontSize: '16px', fontWeight: 600 }}>
                  Service History for {selectedEquipment.equipment_id}
                </h3>
                <div style={{ maxHeight: '400px', overflowY: 'auto' }}>
                  {selectedEquipment.service_history && selectedEquipment.service_history.length > 0 ? (
                    selectedEquipment.service_history.map(service => (
                      <div key={service.service_id} style={{
                        padding: '16px',
                        marginBottom: '12px',
                        backgroundColor: 'white',
                        borderRadius: '8px',
                        border: '1px solid #e5e7eb'
                      }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                          <span style={{ fontWeight: 600, fontSize: '14px' }}>{service.service_type}</span>
                          <span style={{
                            padding: '2px 8px',
                            borderRadius: '4px',
                            fontSize: '11px',
                            fontWeight: 600,
                            backgroundColor: service.service_type === 'Emergency' ? '#fee2e2' : '#dbeafe',
                            color: service.service_type === 'Emergency' ? '#991b1b' : '#1e40af'
                          }}>
                            {service.service_type}
                          </span>
                        </div>
                        <div style={{ fontSize: '13px', color: '#6b7280', marginBottom: '8px' }}>
                          <div><strong>Date:</strong> {formatDate(service.service_date)}</div>
                          <div><strong>Technician:</strong> {service.technician}</div>
                          <div><strong>Duration:</strong> {service.duration_hours.toFixed(1)}h | <strong>Cost:</strong> ${service.cost.toFixed(2)}</div>
                        </div>
                        <div style={{ fontSize: '13px', marginTop: '8px', padding: '8px', backgroundColor: '#f9fafb', borderRadius: '4px' }}>
                          <div style={{ fontWeight: 500, marginBottom: '4px' }}>Findings:</div>
                          <div>{service.findings}</div>
                        </div>
                        <div style={{ fontSize: '13px', marginTop: '8px', padding: '8px', backgroundColor: '#f0fdf4', borderRadius: '4px' }}>
                          <div style={{ fontWeight: 500, marginBottom: '4px' }}>Actions Taken:</div>
                          <div>{service.actions_taken}</div>
                        </div>
                        {service.parts_replaced && service.parts_replaced.length > 0 && (
                          <div style={{ fontSize: '12px', marginTop: '8px', color: '#6b7280' }}>
                            <strong>Parts Replaced:</strong> {service.parts_replaced.join(', ')}
                          </div>
                        )}
                      </div>
                    ))
                  ) : (
                    <p style={{ textAlign: 'center', color: '#6b7280', padding: '40px' }}>No service history available</p>
                  )}
                </div>
              </div>
            )}

            {/* Maintenance Report Modal */}
            {modalType === 'maintenanceReport' && (
              <div>
                <h3 style={{ marginBottom: '12px', fontSize: '16px', fontWeight: 600 }}>Maintenance Report Configuration</h3>
                <div style={{ display: 'grid', gap: '16px' }}>
                  <div>
                    <label style={{ display: 'block', marginBottom: '4px', fontSize: '14px', fontWeight: 500 }}>Report Period:</label>
                    <select style={{ width: '100%', padding: '8px', border: '1px solid #e5e7eb', borderRadius: '4px' }}>
                      <option>Last 30 Days</option>
                      <option>Last 90 Days</option>
                      <option>Last 6 Months</option>
                      <option>Last Year</option>
                      <option>Custom Range</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ display: 'block', marginBottom: '4px', fontSize: '14px', fontWeight: 500 }}>Include:</label>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <input type="checkbox" defaultChecked />
                        <span style={{ fontSize: '14px' }}>Preventive Maintenance</span>
                      </label>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <input type="checkbox" defaultChecked />
                        <span style={{ fontSize: '14px' }}>Corrective Maintenance</span>
                      </label>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <input type="checkbox" />
                        <span style={{ fontSize: '14px' }}>Emergency Service</span>
                      </label>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <input type="checkbox" defaultChecked />
                        <span style={{ fontSize: '14px' }}>Cost Analysis</span>
                      </label>
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => {
                    showAlert('success', 'Maintenance report generated successfully!');
                    setShowModal(false);
                  }}
                  style={{
                    marginTop: '20px',
                    padding: '10px 20px',
                    backgroundColor: '#10b981',
                    color: 'white',
                    border: 'none',
                    borderRadius: '6px',
                    cursor: 'pointer',
                    fontWeight: 500,
                    width: '100%'
                  }}
                >
                  Generate Maintenance Report
                </button>
              </div>
            )}

            {/* All Report Modals - Unified Handler */}
            {(modalType === 'qualificationStatusReport' || 
              modalType === 'sparePartsInventory' || 
              modalType === 'consumablesExpiryReport' || 
              modalType === 'performanceAnalytics' || 
              modalType === 'complianceSummary' || 
              modalType === 'riskAssessmentReport' || 
              modalType === 'annualSummaryReport' || 
              modalType === 'customReportBuilder' ||
              modalType === 'auditTrail') && (
              <div>
                <p style={{ fontSize: '14px', color: '#6b7280', marginBottom: '20px' }}>
                  Configure your report parameters and generate a comprehensive analysis.
                </p>
                <div style={{ display: 'grid', gap: '16px' }}>
                  <div>
                    <label style={{ display: 'block', marginBottom: '4px', fontSize: '14px', fontWeight: 500 }}>Report Period:</label>
                    <select style={{ width: '100%', padding: '8px', border: '1px solid #e5e7eb', borderRadius: '4px' }}>
                      <option>Last 30 Days</option>
                      <option>Last 90 Days</option>
                      <option>Last 6 Months</option>
                      <option>Last Year</option>
                      <option>Custom Range</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ display: 'block', marginBottom: '4px', fontSize: '14px', fontWeight: 500 }}>Report Format:</label>
                    <select style={{ width: '100%', padding: '8px', border: '1px solid #e5e7eb', borderRadius: '4px' }}>
                      <option>PDF Document</option>
                      <option>Excel Spreadsheet</option>
                      <option>CSV File</option>
                      <option>Word Document</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ display: 'block', marginBottom: '4px', fontSize: '14px', fontWeight: 500 }}>Include:</label>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <input type="checkbox" defaultChecked />
                        <span style={{ fontSize: '14px' }}>Summary Statistics</span>
                      </label>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <input type="checkbox" defaultChecked />
                        <span style={{ fontSize: '14px' }}>Detailed Records</span>
                      </label>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <input type="checkbox" defaultChecked />
                        <span style={{ fontSize: '14px' }}>Charts & Graphs</span>
                      </label>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <input type="checkbox" />
                        <span style={{ fontSize: '14px' }}>Cost Analysis</span>
                      </label>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <input type="checkbox" />
                        <span style={{ fontSize: '14px' }}>Trend Comparisons</span>
                      </label>
                    </div>
                  </div>
                  {modalType === 'customReportBuilder' && (
                    <div>
                      <label style={{ display: 'block', marginBottom: '4px', fontSize: '14px', fontWeight: 500 }}>Custom Fields:</label>
                      <textarea
                        placeholder="Enter custom field selections..."
                        style={{ width: '100%', padding: '8px', border: '1px solid #e5e7eb', borderRadius: '4px', minHeight: '80px' }}
                      />
                    </div>
                  )}
                </div>
                <button
                  onClick={() => {
                    const reportName = modalType.replace(/([A-Z])/g, ' $1').trim();
                    showAlert('success', `${reportName} generated successfully!`);
                    setShowModal(false);
                  }}
                  style={{
                    marginTop: '20px',
                    padding: '10px 20px',
                    backgroundColor: '#10b981',
                    color: 'white',
                    border: 'none',
                    borderRadius: '6px',
                    cursor: 'pointer',
                    fontWeight: 500,
                    width: '100%'
                  }}
                >
                  Generate Report
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Confirmation Dialog */}
      <ConfirmationDialog
        isOpen={showConfirmDialog}
        title={confirmTitle}
        message={confirmMessage}
        onConfirm={() => confirmAction()}
        onCancel={() => setShowConfirmDialog(false)}
        confirmText="Delete"
        confirmColor="#ef4444"
      />
    </div>
  );
};


const ValidationOfControlsDashboard = ({ onNavigate }) => {
  const [activeTab, setActiveTab] = useState('overview');
  const [selectedParameter, setSelectedParameter] = useState('DP');
  const [hvacData, setHvacData] = useState([]);
  const [changeControls, setChangeControls] = useState([]);
  const [capas, setCAPAs] = useState([]);
  const [showQualificationDashboard, setShowQualificationDashboard] = useState(false);
  
  useEffect(() => {
    // Initialize sample data
    const mockHVAC = [];
    for (let i = 0; i < 50; i++) {
      mockHVAC.push({
        Record_ID: i,
        Time_stamp: new Date(Date.now() - i * 3600000).toISOString(),
        DP_Actual_Pa: 14 + Math.random() * 3,
        Temp_Actual_C: 20 + Math.random() * 2,
        RH_Actual_percent: 44 + Math.random() * 4,
        ACH_Actual: 18 + Math.random() * 4
      });
    }
    setHvacData(mockHVAC);
    
    // Initialize Change Controls
    setChangeControls([
      {
        id: 'CC-2025-001',
        changeType: 'PID Parameter Adjustment',
        description: 'DP PID tuning optimization',
        justification: 'Improve stability and reduce oscillations',
        riskAssessment: 'Low - Standard procedure with rollback',
        status: 'Under Review',
        priority: 'Medium',
        submittedBy: 'John Smith',
        submittedDate: '2025-10-01T10:00:00Z',
        affectedSystems: ['HVAC-B1-AsepticCore'],
        pidAdjustments: {
          Kp: 1.2, Ki: 0.15, Kd: 0.08,
          setpoint: 15, processVariable: 14.5,
          error: 0.5, integral: 0, derivative: 0, output: 0
        }
      },
      {
        id: 'CC-2025-002',
        changeType: 'Temperature Control Update',
        description: 'Seasonal temperature adjustment',
        justification: 'Maintain optimal conditions',
        riskAssessment: 'Low - Within validated range',
        status: 'Approved',
        priority: 'Low',
        submittedBy: 'Sarah Johnson',
        submittedDate: '2025-09-15T14:30:00Z',
        approvedBy: 'QA Manager',
        affectedSystems: ['HVAC-B2-FillRoom']
      }
    ]);
    
    // Initialize CAPAs
    setCAPAs([
      {
        id: 'CAPA-2025-001',
        type: 'Corrective',
        description: 'Repeated DP alerts in Filling Room 1',
        rootCause: 'HEPA filter approaching end of life',
        actionPlan: 'Schedule HEPA replacement during maintenance',
        status: 'In Progress',
        priority: 'High',
        assignedTo: 'Maintenance Team',
        dueDate: '2025-11-15T00:00:00Z',
        relatedValidation: 'Validated Facilities'
      },
      {
        id: 'CAPA-2025-002',
        type: 'Preventive',
        description: 'Implement predictive maintenance for HVAC',
        rootCause: 'Historical failure patterns identified',
        actionPlan: 'Install sensors and ML-based monitoring',
        status: 'Under Review',
        priority: 'Medium',
        assignedTo: 'Engineering Team',
        dueDate: '2025-12-31T00:00:00Z',
        relatedValidation: 'Qualified Equipment'
      },
      {
        id: 'CAPA-2025-003',
        type: 'Corrective',
        description: 'Temperature excursion weekend event',
        rootCause: 'Chiller malfunction - low refrigerant',
        actionPlan: 'Refrigerant replenished, monitoring increased',
        status: 'Closed',
        priority: 'Critical',
        assignedTo: 'HVAC Specialist',
        dueDate: '2025-10-10T00:00:00Z',
        completedDate: '2025-10-12T15:00:00Z',
        effectiveness: 'Effective',
        relatedValidation: 'Validated Facilities'
      }
    ]);
  }, []);
  
  const handleChangeControlUpdate = (change) => {
    setChangeControls(prev => prev.map(c => c.id === change.id ? change : c));
  };
  
  const handleCAPAUpdate = (capa) => {
    setCAPAs(prev => prev.map(c => c.id === capa.id ? capa : c));
  };
  
  const handleAddChangeControl = (change) => {
    setChangeControls(prev => [...prev, change]);
  };
  
  const handleAddCAPA = (capa) => {
    setCAPAs(prev => [...prev, capa]);
  };
  
  const validationItems = [
    { name: 'Trained Personnel', percentage: 92 },
    { name: 'Qualified Equipment', percentage: 88 },
    { name: 'Verified Methods', percentage: 95 },
    { name: 'Validated Facilities', percentage: 85 }
  ];
  
  const capaStats = {
    total: capas.length,
    open: capas.filter(c => c.status === 'Open').length,
    inProgress: capas.filter(c => c.status === 'In Progress').length,
    closed: capas.filter(c => c.status === 'Closed').length,
    overdue: capas.filter(c => new Date(c.dueDate) < new Date() && c.status !== 'Closed').length
  };
  
  const changeControlStats = {
    total: changeControls.length,
    draft: changeControls.filter(c => c.status === 'Draft').length,
    underReview: changeControls.filter(c => c.status === 'Under Review').length,
    approved: changeControls.filter(c => c.status === 'Approved').length,
    implemented: changeControls.filter(c => c.status === 'Implemented').length
  };
  
  // If Qualification Dashboard is active, show it instead
  if (showQualificationDashboard) {
    return <QualificationValidationDashboard onBack={() => setShowQualificationDashboard(false)} />;
  }
  
  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-green-500 to-green-600 rounded-xl p-6 text-white shadow-lg">
        <div className="flex items-center justify-between mb-4">
          <div className="flex-1">
            <h2 className="text-2xl font-bold">Validation of Controls</h2>
            <p className="text-sm text-green-100 mt-1">Overall Completion: 90%</p>
          </div>
          <div className="flex gap-2">
            <div className="bg-white bg-opacity-20 px-3 py-1 rounded-full text-sm font-medium">
              CAPAs: {capaStats.total}
            </div>
            <div className="bg-white bg-opacity-20 px-3 py-1 rounded-full text-sm font-medium">
              Changes: {changeControlStats.total}
            </div>
          </div>
        </div>
        
        <div className="grid grid-cols-4 gap-4">
          {validationItems.map((item, idx) => (
            <div 
              key={idx} 
              className={`bg-white bg-opacity-20 backdrop-blur-sm rounded-lg p-4 ${
                idx < 3 ? 'cursor-pointer hover:bg-opacity-30 transition-all transform hover:scale-105' : ''
              }`}
              onClick={
                idx === 0 ? () => onNavigate('Personnel Qualification & Requalification')
                : idx === 1 ? () => setShowQualificationDashboard(true)
                : idx === 2 ? () => onNavigate('Analytical Method Qualification & Lifecycle')
                : undefined
              }
            >
              <div className="mb-2">
                {idx === 0 && <Users className="w-5 h-5 mb-2" />}
                {idx === 1 && <Activity className="w-5 h-5 mb-2" />}
                {idx === 2 && <Beaker className="w-5 h-5 mb-2" />}
                {idx === 3 && <Building2 className="w-5 h-5 mb-2" />}
              </div>
              <p className="text-xs font-medium mb-3">{item.name}</p>
              <div className="flex items-center justify-between">
                <div className="w-full bg-green-400 rounded-full h-2 mr-2">
                  <div 
                    className="bg-white rounded-full h-2"
                    style={{ width: `${item.percentage}%` }}
                  />
                </div>
                <span className="text-xs font-semibold whitespace-nowrap">{item.percentage}%</span>
              </div>
            </div>
          ))}
        </div>
      </div>
      
      <div className="bg-white rounded-lg shadow">
        <div className="border-b">
          <div className="flex">
            <button
              onClick={() => setActiveTab('overview')}
              className={`px-6 py-3 font-medium transition ${
                activeTab === 'overview'
                  ? 'text-blue-600 border-b-2 border-blue-600'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Overview
            </button>
            <button
              onClick={() => setActiveTab('pid')}
              className={`px-6 py-3 font-medium transition ${
                activeTab === 'pid'
                  ? 'text-blue-600 border-b-2 border-blue-600'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              HVAC PID Control
            </button>
            <button
              onClick={() => setActiveTab('capas')}
              className={`px-6 py-3 font-medium transition ${
                activeTab === 'capas'
                  ? 'text-blue-600 border-b-2 border-blue-600'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              CAPAs ({capaStats.total})
            </button>
            <button
              onClick={() => setActiveTab('changes')}
              className={`px-6 py-3 font-medium transition ${
                activeTab === 'changes'
                  ? 'text-blue-600 border-b-2 border-blue-600'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Change Controls ({changeControlStats.total})
            </button>
            <button
              onClick={() => setActiveTab('trending')}
              className={`px-6 py-3 font-medium transition ${
                activeTab === 'trending'
                  ? 'text-blue-600 border-b-2 border-blue-600'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Trending & SPC
            </button>
            <button
              onClick={() => setActiveTab('reports')}
              className={`px-6 py-3 font-medium transition ${
                activeTab === 'reports'
                  ? 'text-blue-600 border-b-2 border-blue-600'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Reports
            </button>
            <button
              onClick={() => setActiveTab('spcchart')}
              className={`px-6 py-3 font-medium transition ${
                activeTab === 'spcchart'
                  ? 'text-blue-600 border-b-2 border-blue-600'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              SPC Chart
            </button>
          </div>
        </div>
        
        <div className="p-6">
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-6">
                <div className="border rounded-lg p-6">
                  <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                    <Target className="w-5 h-5 text-blue-600" />
                    CAPA Summary
                  </h3>
                  <div className="space-y-3">
                    <div className="flex justify-between"><span className="text-sm text-gray-600">Total</span><span className="font-bold text-lg">{capaStats.total}</span></div>
                    <div className="flex justify-between"><span className="text-sm text-gray-600">Open</span><span className="font-semibold text-red-600">{capaStats.open}</span></div>
                    <div className="flex justify-between"><span className="text-sm text-gray-600">In Progress</span><span className="font-semibold text-blue-600">{capaStats.inProgress}</span></div>
                    <div className="flex justify-between"><span className="text-sm text-gray-600">Closed</span><span className="font-semibold text-green-600">{capaStats.closed}</span></div>
                    {capaStats.overdue > 0 && (
                      <div className="flex justify-between pt-2 border-t"><span className="text-sm text-red-600 font-medium">Overdue</span><span className="font-bold text-red-600">{capaStats.overdue}</span></div>
                    )}
                  </div>
                </div>
                
                <div className="border rounded-lg p-6">
                  <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                    <GitBranch className="w-5 h-5 text-blue-600" />
                    Change Control Summary
                  </h3>
                  <div className="space-y-3">
                    <div className="flex justify-between"><span className="text-sm text-gray-600">Total</span><span className="font-bold text-lg">{changeControlStats.total}</span></div>
                    <div className="flex justify-between"><span className="text-sm text-gray-600">Draft</span><span className="font-semibold text-gray-600">{changeControlStats.draft}</span></div>
                    <div className="flex justify-between"><span className="text-sm text-gray-600">Under Review</span><span className="font-semibold text-blue-600">{changeControlStats.underReview}</span></div>
                    <div className="flex justify-between"><span className="text-sm text-gray-600">Approved</span><span className="font-semibold text-green-600">{changeControlStats.approved}</span></div>
                    <div className="flex justify-between"><span className="text-sm text-gray-600">Implemented</span><span className="font-semibold text-purple-600">{changeControlStats.implemented}</span></div>
                  </div>
                </div>
              </div>
              
              <div className="bg-blue-50 rounded-lg p-4">
                <h4 className="font-semibold text-blue-900 mb-2 flex items-center gap-2">
                  <Shield className="w-4 h-4" />
                  Validation Requirements (EU GMP Annex 1:2022)
                </h4>
                <ul className="text-sm text-blue-800 space-y-1">
                  <li>• <strong>§4.18:</strong> Personnel qualification and training verification required</li>
                  <li>• <strong>§5.3:</strong> Equipment qualification (IQ/OQ/PQ) must be current</li>
                  <li>• <strong>§8.7:</strong> All CAPAs must be closed within specified timeframes</li>
                  <li>• <strong>§9.2:</strong> Change control mandatory for critical system modifications</li>
                </ul>
              </div>
            </div>
          )}
          
          {activeTab === 'pid' && (
            <div className="space-y-6">
              <div className="flex gap-4 mb-6">
                {['DP', 'Temp', 'RH', 'ACH'].map(param => (
                  <button
                    key={param}
                    onClick={() => setSelectedParameter(param)}
                    className={`px-6 py-3 rounded-lg font-medium transition ${
                      selectedParameter === param
                        ? 'bg-blue-600 text-white shadow-lg'
                        : 'bg-white text-gray-700 hover:bg-gray-50 shadow'
                    }`}
                  >
                    {param}
                  </button>
                ))}
              </div>
              
              <HVACPIDController
                parameter={selectedParameter}
                data={hvacData}
                onChangeControl={handleAddChangeControl}
              />
            </div>
          )}
          
          {activeTab === 'capas' && (
            <CAPAManager
              capas={capas}
              onUpdate={handleCAPAUpdate}
              onAdd={handleAddCAPA}
            />
          )}
          
          {activeTab === 'changes' && (
            <ChangeControlManager
              changes={changeControls}
              onUpdate={handleChangeControlUpdate}
            />
          )}
          
          {activeTab === 'trending' && (
            <TrendingAndSPCDashboard hvacData={hvacData} />
          )}
          
          {activeTab === 'reports' && (
            <ValidationReportsDashboard 
              capas={capas}
              changeControls={changeControls}
              validationItems={validationItems}
            />
          )}
          
          {activeTab === 'spcchart' && (
            <SPCChartDashboard hvacData={hvacData} />
          )}
        </div>
      </div>
    </div>
  );
};


const CCSeCTDDashboard = () => {
  const [activeView, setActiveView] = useState('main');
  const [activeDashboard, setActiveDashboard] = useState(null);

  const navigateToDashboard = (dashboardName) => {
    setActiveDashboard(dashboardName);
    setActiveView('subdashboard');
  };

  const navigateToEnvironmentalMonitoringTab = (tabName) => {
    setActiveDashboard('Environmental Monitoring');
    setActiveView('subdashboard');
    setTimeout(() => {
      const event = new CustomEvent('setEMTab', { detail: { tab: tabName } });
      window.dispatchEvent(event);
    }, 100);
  };

  const navigateToMain = () => {
    setActiveDashboard(null);
    setActiveView('main');
  };

  const getBreadcrumb = () => {
    const crumbs = [{ label: 'CCS-eCTD Framework', onClick: navigateToMain }];
    if (activeDashboard) {
      crumbs.push({ label: activeDashboard, onClick: null });
    }
    return crumbs;
  };

  const MainDashboard = () => {
    const completionData = {
      governance: { percentage: 85, color: 'bg-blue-500' },
      monitoring: {
        overall: 83,
        personnel: 92,
        inProcess: 88,
        material: 80,
        environmental: 94,
        utility: 68,
        pest: 78
      },
      validation: {
        overall: 88,
        personnelQual: 89,
        processQual: 85,
        analyticalQual: 91,
        facilityQual: 87
      },
      contamination: {
        overall: 87,
        personnelTraining: 93,
        processDesign: 86,
        vendorMaterial: 84,
        equipmentDesign: 88,
        facilityDesign: 90
      },
      foundation: {
        overall: 86,
        personnelAwareness: 87,
        qualityRisk: 92,
        scientificKnowledge: 91
      }
    };
    
    const monitoringItems = [
      { 
        name: 'Personnel Monitoring', 
        percentage: 92, 
        icon: Users, 
        onClick: () => navigateToEnvironmentalMonitoringTab('personnel')
      },
      { name: 'In-process Monitoring', percentage: 88, icon: Activity, onClick: () => navigateToDashboard('In-process Monitoring') },
      { name: 'Material Monitoring', percentage: 80, icon: Droplets, onClick: () => navigateToDashboard('Material Monitoring') },
      { 
        name: 'Environmental Monitoring', 
        percentage: 94, 
        icon: Eye, 
        onClick: () => navigateToDashboard('Environmental Monitoring')
      },
      { name: 'Utility Monitoring', percentage: 68, icon: Wind, onClick: null, hasSubItems: true },
      { name: 'Pest Controls', percentage: 78, icon: Shield, onClick: () => navigateToDashboard('Pest Controls') }
    ];

    const utilitySubItems = [
      { 
        name: 'HVAC Telemetry', 
        icon: Wind, 
        onClick: () => navigateToDashboard('HVAC Telemetry')
      },
      { name: 'Water Systems (PW / WFI)', icon: Droplets, onClick: () => navigateToDashboard('Water Systems (PW / WFI)') },
      { name: 'Pure Steam & Process Gases', icon: Thermometer, onClick: () => navigateToDashboard('Pure Steam & Process Gases') }
    ];

    const validationItems = [
      { name: 'Personnel Qual. & Requalification', percentage: 89, target: 'Personnel Qualification & Requalification' },
      { name: 'Process Qual. & Lifecycle', percentage: 85, target: 'Process Qualification & Lifecycle' },
      { name: 'Analytical Method Qual. & Lifecycle', percentage: 91, target: 'Analytical Method Qualification & Lifecycle' },
      { name: 'Facility / Utility / Equip. Qual. & Requalification', percentage: 87 }
    ];

    const contaminationItems = [
      { name: 'Personnel Training, Hygiene, & Gowning', percentage: 93, target: 'Personnel Training, Hygiene & Gowning' },
      { name: 'Process Design', percentage: 86, target: 'Process Design' },
      { name: 'Vendor, Material, Consumable, Containers', percentage: 84, target: 'Vendor, Material, Consumable, Containers' },
      { name: 'Equipment Design, Cleaning, Sanitization', percentage: 88, target: 'Equipment Design, Cleaning, Sanitization' },
      { name: 'Facility & Utility Design, Cleaning, Sanitization', percentage: 90, target: 'Facility & Utility Design, Cleaning, Sanitization' }
    ];

    const foundationItems = [
      { name: 'Personnel Awareness / Quality Culture', percentage: 87, onClick: () => navigateToDashboard('Foundation Elements') },
      { name: 'Quality Risk Management', percentage: 92, onClick: () => navigateToDashboard('Foundation Elements') },
      { name: 'Scientific Knowledge', percentage: 91, onClick: () => navigateToDashboard('Foundation Elements') }
    ];

    return (
      <div className="space-y-6">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900">CSS-eCTD Framework</h1>
          <p className="text-sm text-gray-600 mt-2">Contamination Control Strategy - enhanced Common Technical Document</p>
        </div>

        <div
          className="bg-gradient-to-r from-blue-500 to-blue-600 rounded-xl p-6 text-white shadow-lg cursor-pointer hover:shadow-2xl transition-all"
          onClick={() => navigateToDashboard('Governance')}
        >
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-xl font-bold">Governance</h2>
              <p className="text-sm text-blue-100 mt-1">Defined oversight and escalation</p>
            </div>
            <div className="text-right">
              <p className="text-3xl font-bold">{completionData.governance.percentage}%</p>
              <p className="text-sm text-blue-100">Complete</p>
            </div>
          </div>
          <div className="w-full bg-blue-400 rounded-full h-3">
            <div 
              className="bg-white rounded-full h-3 transition-all duration-500"
              style={{ width: `${completionData.governance.percentage}%` }}
            />
          </div>
        </div>

        <div className="bg-gradient-to-r from-purple-500 to-purple-600 rounded-xl p-6 text-white shadow-lg">
          <div className="mb-4">
            <h2 className="text-xl font-bold">Monitoring of Controls</h2>
            <p className="text-sm text-purple-100 mt-1">Overall Completion: {completionData.monitoring.overall}%</p>
          </div>
          <div className="grid grid-cols-3 gap-4">
            {monitoringItems.map((item, idx) => (
              <div key={idx} className="space-y-2">
                <div 
                  className={`bg-white bg-opacity-20 backdrop-blur-sm rounded-lg p-4 ${item.onClick ? 'cursor-pointer hover:bg-opacity-30 transition-all' : ''}`}
                  onClick={item.onClick}
                >
                  <div className="flex items-center justify-between mb-2">
                    <item.icon className="w-5 h-5" />
                    {item.onClick && <ChevronRight className="w-4 h-4" />}
                  </div>
                  <p className="text-sm font-medium mb-2">{item.name}</p>
                  <div className="flex items-center justify-between">
                    <div className="w-full bg-purple-400 rounded-full h-2 mr-2">
                      <div 
                        className="bg-white rounded-full h-2"
                        style={{ width: `${item.percentage}%` }}
                      />
                    </div>
                    <span className="text-xs font-semibold whitespace-nowrap">{item.percentage}%</span>
                  </div>
                </div>
                
                {item.hasSubItems && utilitySubItems.map((subItem, subIdx) => (
                  <div 
                    key={subIdx}
                    className="bg-white bg-opacity-15 backdrop-blur-sm rounded-lg p-3 ml-4 cursor-pointer hover:bg-opacity-25 transition-all border-l-4 border-white border-opacity-40"
                    onClick={subItem.onClick}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center">
                        <subItem.icon className="w-4 h-4 mr-2" />
                        <p className="text-xs font-medium">{subItem.name}</p>
                      </div>
                      <ChevronRight className="w-3 h-3" />
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>

        <div 
          className="bg-gradient-to-r from-green-500 to-green-600 rounded-xl p-6 text-white shadow-lg cursor-pointer hover:shadow-2xl transition-all transform hover:scale-[1.02]"
          onClick={() => navigateToDashboard('Validation of Controls')}
        >
          <div className="flex items-center mb-4">
            <div className="flex-1">
              <h2 className="text-xl font-bold">Validation of Controls</h2>
              <p className="text-sm text-green-100 mt-1">Overall Completion: {completionData.validation.overall}%</p>
            </div>
            <div className="bg-white bg-opacity-20 px-3 py-1 rounded-full text-sm font-medium">
              Investigation (CAPAs)
            </div>
            <div className="bg-white bg-opacity-20 px-3 py-1 rounded-full text-sm font-medium ml-2">
              Change Control
            </div>
          </div>
          <div className="grid grid-cols-4 gap-4">
            {validationItems.map((item, idx) => (
              <div
                key={idx}
                className={`bg-white bg-opacity-20 backdrop-blur-sm rounded-lg p-4 ${item.target ? 'hover:bg-opacity-30 transition-all' : ''}`}
                onClick={item.target ? (e) => { e.stopPropagation(); navigateToDashboard(item.target); } : undefined}
              >
                <div className="mb-2">
                  {idx === 0 && <Users className="w-5 h-5 mb-2" />}
                  {idx === 1 && <Activity className="w-5 h-5 mb-2" />}
                  {idx === 2 && <Beaker className="w-5 h-5 mb-2" />}
                  {idx === 3 && <Building2 className="w-5 h-5 mb-2" />}
                </div>
                <p className="text-xs font-medium mb-3">{item.name}</p>
                <div className="flex items-center justify-between">
                  <div className="w-full bg-green-400 rounded-full h-2 mr-2">
                    <div 
                      className="bg-white rounded-full h-2"
                      style={{ width: `${item.percentage}%` }}
                    />
                  </div>
                  <span className="text-xs font-semibold whitespace-nowrap">{item.percentage}%</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-gradient-to-r from-red-500 to-red-600 rounded-xl p-6 text-white shadow-lg">
          <div className="mb-4">
            <h2 className="text-xl font-bold">Contamination Controls</h2>
            <p className="text-sm text-red-100 mt-1">Overall Completion: {completionData.contamination.overall}%</p>
          </div>
          <div className="grid grid-cols-5 gap-4">
            {contaminationItems.map((item, idx) => (
              <div
                key={idx}
                className="bg-white bg-opacity-20 backdrop-blur-sm rounded-lg p-4 cursor-pointer hover:bg-opacity-30 transition-all"
                onClick={() => navigateToDashboard(item.target)}
              >
                <div className="mb-2">
                  {idx === 0 && <Users className="w-5 h-5 mb-2" />}
                  {idx === 1 && <Activity className="w-5 h-5 mb-2" />}
                  {idx === 2 && <Droplets className="w-5 h-5 mb-2" />}
                  {idx === 3 && <Shield className="w-5 h-5 mb-2" />}
                  {idx === 4 && <Building2 className="w-5 h-5 mb-2" />}
                </div>
                <p className="text-xs font-medium mb-3">{item.name}</p>
                <div className="flex items-center justify-between">
                  <div className="w-full bg-red-400 rounded-full h-2 mr-2">
                    <div 
                      className="bg-white rounded-full h-2"
                      style={{ width: `${item.percentage}%` }}
                    />
                  </div>
                  <span className="text-xs font-semibold whitespace-nowrap">{item.percentage}%</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-gradient-to-r from-blue-600 to-blue-700 rounded-xl p-6 text-white shadow-lg">
          <div className="mb-4">
            <h2 className="text-xl font-bold">Foundation Elements</h2>
            <p className="text-sm text-blue-100 mt-1">Overall Completion: {completionData.foundation.overall}%</p>
          </div>
          <div className="grid grid-cols-3 gap-4">
            {foundationItems.map((item, idx) => (
              <div 
                key={idx} 
                className={`bg-white bg-opacity-20 backdrop-blur-sm rounded-lg p-5 ${item.onClick ? 'cursor-pointer hover:bg-opacity-30 transition-all' : ''}`}
                onClick={item.onClick}
              >
                <div className="flex items-center justify-between mb-2">
                  <div>
                    {idx === 0 && <Users className="w-6 h-6 mb-2" />}
                    {idx === 1 && <Shield className="w-6 h-6 mb-2" />}
                    {idx === 2 && <Beaker className="w-6 h-6 mb-2" />}
                  </div>
                  {item.onClick && <ChevronRight className="w-5 h-5" />}
                </div>
                <p className="text-sm font-medium mb-3">{item.name}</p>
                <div className="flex items-center justify-between">
                  <div className="w-full bg-blue-400 rounded-full h-2 mr-3">
                    <div 
                      className="bg-white rounded-full h-2"
                      style={{ width: `${item.percentage}%` }}
                    />
                  </div>
                  <span className="text-sm font-semibold whitespace-nowrap">{item.percentage}%</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-gradient-to-r from-gray-700 to-gray-800 rounded-xl p-6 text-white">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <FileCheck className="w-7 h-7" />
              <div>
                <h3 className="text-xl font-bold">Regulatory Framework & Guidelines</h3>
                <p className="text-sm text-gray-300 mt-1">International standards for sterile manufacturing compliance</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-4 mb-6">
            <a 
              href="https://health.ec.europa.eu/system/files/2022-08/20220825_gmp-an1_en_0.pdf"
              target="_blank"
              rel="noopener noreferrer"
              className="bg-white bg-opacity-10 hover:bg-opacity-20 backdrop-blur-sm rounded-lg p-4 transition-all cursor-pointer border border-white border-opacity-20 hover:border-opacity-40 group"
            >
              <div className="flex items-start justify-between mb-3">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <Globe className="w-4 h-4 text-blue-300" />
                    <span className="text-xs font-semibold text-blue-200 uppercase tracking-wide">European Commission</span>
                  </div>
                  <h4 className="text-sm font-bold mb-1 group-hover:text-blue-200 transition-colors">EU GMP Annex 1 (2022)</h4>
                  <p className="text-xs text-gray-300 mb-2">Manufacture of Sterile Medicinal Products</p>
                </div>
                <ExternalLink className="w-4 h-4 flex-shrink-0 opacity-60 group-hover:opacity-100 transition-opacity" />
              </div>
              <div className="border-t border-white border-opacity-20 pt-3">
                <p className="text-xs font-semibold text-gray-400 mb-1">KEY SECTIONS</p>
                <p className="text-xs text-gray-200">§4.18, §4.31, §5.21, §8.20</p>
              </div>
            </a>

            <a 
              href="https://cdn.who.int/media/docs/default-source/medicines/norms-and-standards/guidelines/production/trs1044-annex-2-gmp-for-sterile-pharmaceutical-products.pdf"
              target="_blank"
              rel="noopener noreferrer"
              className="bg-white bg-opacity-10 hover:bg-opacity-20 backdrop-blur-sm rounded-lg p-4 transition-all cursor-pointer border border-white border-opacity-20 hover:border-opacity-40 group"
            >
              <div className="flex items-start justify-between mb-3">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <Globe className="w-4 h-4 text-teal-300" />
                    <span className="text-xs font-semibold text-teal-200 uppercase tracking-wide">WHO</span>
                  </div>
                  <h4 className="text-sm font-bold mb-1 group-hover:text-teal-200 transition-colors">WHO TRS 1044 Annex 2</h4>
                  <p className="text-xs text-gray-300 mb-2">GMP for Sterile Pharmaceutical Products</p>
                </div>
                <ExternalLink className="w-4 h-4 flex-shrink-0 opacity-60 group-hover:opacity-100 transition-opacity" />
              </div>
              <div className="border-t border-white border-opacity-20 pt-3">
                <p className="text-xs font-semibold text-gray-400 mb-1">KEY FOCUS</p>
                <p className="text-xs text-gray-200">Environmental monitoring, Contamination control</p>
              </div>
            </a>

            <a 
              href="https://www.gmp-compliance.org/files/guidemgr/pe-009-17-gmp-guide-xannexes.pdf"
              target="_blank"
              rel="noopener noreferrer"
              className="bg-white bg-opacity-10 hover:bg-opacity-20 backdrop-blur-sm rounded-lg p-4 transition-all cursor-pointer border border-white border-opacity-20 hover:border-opacity-40 group"
            >
              <div className="flex items-start justify-between mb-3">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <Globe className="w-4 h-4 text-purple-300" />
                    <span className="text-xs font-semibold text-purple-200 uppercase tracking-wide">PIC/S</span>
                  </div>
                  <h4 className="text-sm font-bold mb-1 group-hover:text-purple-200 transition-colors">PIC/S PE 009-17 (2023)</h4>
                  <p className="text-xs text-gray-300 mb-2">GMP Guide with Annex 1</p>
                </div>
                <ExternalLink className="w-4 h-4 flex-shrink-0 opacity-60 group-hover:opacity-100 transition-opacity" />
              </div>
              <div className="border-t border-white border-opacity-20 pt-3">
                <p className="text-xs font-semibold text-gray-400 mb-1">SCOPE</p>
                <p className="text-xs text-gray-200">Harmonized GMP standards, Annex 1 compliance</p>
              </div>
            </a>

            <a 
              href="https://www.fda.gov/media/71026/download"
              target="_blank"
              rel="noopener noreferrer"
              className="bg-white bg-opacity-10 hover:bg-opacity-20 backdrop-blur-sm rounded-lg p-4 transition-all cursor-pointer border border-white border-opacity-20 hover:border-opacity-40 group"
            >
              <div className="flex items-start justify-between mb-3">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <Globe className="w-4 h-4 text-red-300" />
                    <span className="text-xs font-semibold text-red-200 uppercase tracking-wide">US FDA</span>
                  </div>
                  <h4 className="text-sm font-bold mb-1 group-hover:text-red-200 transition-colors">FDA Guidance (2004)</h4>
                  <p className="text-xs text-gray-300 mb-2">Sterile Drug Products - Aseptic Processing</p>
                </div>
                <ExternalLink className="w-4 h-4 flex-shrink-0 opacity-60 group-hover:opacity-100 transition-opacity" />
              </div>
              <div className="border-t border-white border-opacity-20 pt-3">
                <p className="text-xs font-semibold text-gray-400 mb-1">COVERAGE</p>
                <p className="text-xs text-gray-200">Aseptic processing, Environmental monitoring</p>
              </div>
            </a>
          </div>

          <div className="bg-white bg-opacity-5 rounded-lg p-4 border border-white border-opacity-10">
            <div className="flex items-start gap-3">
              <BookOpen className="w-5 h-5 flex-shrink-0 mt-0.5 text-gray-300" />
              <div className="flex-1">
                <h4 className="text-sm font-bold mb-2 text-gray-200">Additional Reference Standards</h4>
                <div className="grid grid-cols-4 gap-3 text-xs">
                  <div className="bg-white bg-opacity-5 rounded p-2">
                    <p className="font-semibold text-gray-200 mb-1">ISO 14644 Series</p>
                    <p className="text-gray-400">Cleanroom classification & monitoring</p>
                  </div>
                  <div className="bg-white bg-opacity-5 rounded p-2">
                    <p className="font-semibold text-gray-200 mb-1">ICH Q9 & Q10</p>
                    <p className="text-gray-400">Quality risk management & systems</p>
                  </div>
                  <div className="bg-white bg-opacity-5 rounded p-2">
                    <p className="font-semibold text-gray-200 mb-1">USP &lt;797&gt;</p>
                    <p className="text-gray-400">Pharmaceutical compounding sterile</p>
                  </div>
                  <div className="bg-white bg-opacity-5 rounded p-2">
                    <p className="font-semibold text-gray-200 mb-1">ISPE Baseline</p>
                    <p className="text-gray-400">Industry best practices guides</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-gray-600 text-center">
            <p className="text-xs text-gray-400">Version 2.0 | October 2025 | Enhanced with Direct Regulatory Access | Formula-Based Alert & Action Limits</p>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      <div className="bg-white border-b border-gray-200 sticky top-0 z-50 shadow-sm">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <Shield className="w-8 h-8 text-blue-600" />
              <div>
                <h1 className="text-xl font-bold text-gray-900">CCS-eCTD Framework</h1>
                <p className="text-xs text-gray-600">Contamination Control Strategy Dashboard</p>
              </div>
            </div>
            <div className="flex items-center space-x-3">
              <button className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
                <Search className="w-5 h-5 text-gray-600" />
              </button>
              <button className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
                <Filter className="w-5 h-5 text-gray-600" />
              </button>
              <button className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
                <Download className="w-5 h-5 text-gray-600" />
              </button>
              <button className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
                <Settings className="w-5 h-5 text-gray-600" />
              </button>
            </div>
          </div>

          {activeDashboard && (
            <div className="flex items-center space-x-2 mt-3 text-sm">
              {getBreadcrumb().map((crumb, idx) => (
                <React.Fragment key={idx}>
                  {idx > 0 && <ChevronRight className="w-4 h-4 text-gray-400" />}
                  <button
                    onClick={crumb.onClick}
                    className={`${
                      idx === getBreadcrumb().length - 1
                        ? 'text-blue-600 font-medium'
                        : 'text-gray-600 hover:text-gray-900'
                    } transition-colors ${!crumb.onClick ? 'cursor-default' : ''}`}
                  >
                    {crumb.label}
                  </button>
                </React.Fragment>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-8">
        {activeView === 'main' && <MainDashboard />}
        {activeView === 'subdashboard' && activeDashboard === 'Environmental Monitoring' && (
          <EnvironmentalMonitoringDashboard />
        )}
        {activeView === 'subdashboard' && activeDashboard === 'HVAC Telemetry' && (
          <HVACDashboard />
        )}
        {activeView === 'subdashboard' && activeDashboard === 'Foundation Elements' && (
          <FoundationElementsDashboard />
        )}
        {activeView === 'subdashboard' && MODULES_BY_TITLE[activeDashboard] && (
          <ControlModule key={activeDashboard} module={MODULES_BY_TITLE[activeDashboard]} />
        )}
        {activeView === 'subdashboard' && activeDashboard === 'Validation of Controls' && (
          <ValidationOfControlsDashboard onNavigate={navigateToDashboard} />
        )}
      </div>

      {activeDashboard && (
        <div className="fixed bottom-8 right-8">
          <button
            onClick={navigateToMain}
            className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-full shadow-lg flex items-center space-x-2 transition-all transform hover:scale-105"
          >
            <Home className="w-5 h-5" />
            <span className="font-medium">Back to Main Dashboard</span>
          </button>
        </div>
      )}
    </div>
  );
};

export default CCSeCTDDashboard;