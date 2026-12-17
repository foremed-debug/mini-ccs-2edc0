<!--
CCS-eCTD Complete Integrated Dashboard
Vue 3 Version with Composition API and TypeScript
Converted from React - REV16 WITH QUALIFICATION

Dependencies:
- Vue 3
- TypeScript
- lucide-vue-next (icons)
- chart.js + vue-chartjs (charts)
- Tailwind CSS (styling)

Installation:
npm install vue@^3.3.0
npm install lucide-vue-next
npm install chart.js vue-chartjs
npm install -D tailwindcss postcss autoprefixer
-->

<script setup lang="ts">
import { ref, reactive, computed, watch, onMounted, onUnmounted, nextTick } from 'vue'
import { 
  Building2, Users, Activity, Droplets, Wind, Shield, AlertTriangle, 
  TrendingUp, Search, Filter, Download, Settings, ChevronRight, Home, 
  Eye, CheckCircle2, Beaker, AlertCircle, CheckCircle, Thermometer, 
  Bell, X, Upload, Plus, Printer, FileSpreadsheet, Save, RefreshCw, 
  ChevronDown, FileText, Award, Target, TrendingDown, BookOpen, Zap, 
  BarChart3, ExternalLink, FileCheck, Globe, GitBranch, PlayCircle, 
  Clock, Gauge, Calendar, Package, Wrench, ClipboardCheck, Edit, 
  Trash2, ShoppingCart 
} from 'lucide-vue-next'

// ==================== INTERFACES ====================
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


// ==================== TYPES ====================
type DashboardView = 'main' | 'subdashboard'
type ActiveDashboard = string | null
type ValidationTab = 'overview' | 'pid' | 'trending' | 'changecontrol' | 'capa' | 'spcchart'
type QualificationTab = 'overview' | 'equipment' | 'maintenance' | 'calibration' | 'spareparts' | 'consumables' | 'trending' | 'schedule'

// ==================== CONSTANTS ====================
const COLORS = {
  primary: ['#3b82f6', '#2563eb', '#1d4ed8', '#1e40af', '#1e3a8a'],
  status: { green: '#10b981', amber: '#f59e0b', red: '#ef4444', blue: '#3b82f6', purple: '#a855f7' }
}

// ==================== UTILITY FUNCTIONS ====================
const generateTrendData = (days: number, endValue: number, variability: number) => {
  const data = []
  let value = endValue
  for (let i = days; i >= 0; i--) {
    value += (Math.random() - 0.5) * variability
    value = Math.max(0, Math.min(100, value))
    const date = new Date(Date.now() - i * 24 * 60 * 60 * 1000)
    data.push({ date: date.toISOString().split('T')[0], value: Math.round(value * 10) / 10 })
  }
  return data
}

const calculateCompositeScore = (kpis: any[]) => {
  if (!kpis || kpis.length === 0) return 0
  const scores = kpis.map(kpi => {
    if (typeof kpi === 'number') return kpi
    const isHigherBetter = !['deviationVisibilityLag'].includes(kpi.id)
    const normalized = isHigherBetter 
      ? Math.max(0, Math.min(100, 70 + 30 * (kpi.current / kpi.target)))
      : Math.max(0, Math.min(100, 70 + 30 * (kpi.target / Math.max(kpi.current, 0.001))))
    return normalized
  })
  return Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
}

const formatDate = (dateString: string | undefined): string => {
  if (!dateString) return 'N/A'
  try {
    const date = new Date(dateString)
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
    return `${months[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`
  } catch {
    return 'Invalid Date'
  }
}

// ==================== STATE MANAGEMENT ====================

// Main application state
const activeView = ref<DashboardView>('main')
const activeDashboard = ref<ActiveDashboard>(null)

// Validation of Controls state
const showQualificationDashboard = ref(false)
const validationActiveTab = ref<ValidationTab>('overview')
const validationSelectedParameter = ref('DP')
const hvacData = ref<any[]>([])
const changeControls = ref<any[]>([])
const capas = ref<any[]>([])

// Qualification Dashboard state
const qualificationActiveTab = ref<QualificationTab>('overview')
const equipment = ref<any[]>([])
const trendData = ref<any[]>([])
const scheduleData = ref<any[]>([])
const searchTerm = ref('')
const showNotifications = ref(false)
const notifications = ref<any[]>([])
const selectedEquipment = ref<any | null>(null)
const showModal = ref(false)
const modalType = ref('')

// Alert state
const alert = ref<{ type: 'success' | 'warning' | 'error', message: string } | null>(null)

// ==================== COMPUTED PROPERTIES ====================

const breadcrumb = computed(() => {
  const crumbs = [{ label: 'CCS-eCTD Framework', onClick: () => navigateToMain() }]
  if (activeDashboard.value) {
    crumbs.push({ label: activeDashboard.value, onClick: null })
  }
  return crumbs
})

const validationItems = computed(() => [
  { name: 'Trained Personnel', percentage: 92, icon: 'Users' },
  { name: 'Qualified Equipment', percentage: 88, icon: 'Activity', clickable: true },
  { name: 'Verified Methods', percentage: 95, icon: 'Beaker' },
  { name: 'Validated Facilities', percentage: 85, icon: 'Building2' }
])

const filteredEquipment = computed(() => {
  if (!searchTerm.value) return equipment.value
  const term = searchTerm.value.toLowerCase()
  return equipment.value.filter(eq => 
    eq.equipment_id.toLowerCase().includes(term) ||
    eq.equipment_type.toLowerCase().includes(term) ||
    eq.manufacturer.toLowerCase().includes(term)
  )
})

// ==================== METHODS ====================

const navigateToDashboard = (dashboardName: string) => {
  activeDashboard.value = dashboardName
  activeView.value = 'subdashboard'
}

const navigateToMain = () => {
  activeDashboard.value = null
  activeView.value = 'main'
  showQualificationDashboard.value = false
}

const navigateToEnvironmentalMonitoringTab = (tabName: string) => {
  activeDashboard.value = 'Environmental Monitoring'
  activeView.value = 'subdashboard'
  setTimeout(() => {
    const event = new CustomEvent('setEMTab', { detail: { tab: tabName } })
    window.dispatchEvent(event)
  }, 100)
}

const openQualificationDashboard = () => {
  showQualificationDashboard.value = true
}

const closeQualificationDashboard = () => {
  showQualificationDashboard.value = false
}

const handleValidationCardClick = (index: number) => {
  if (index === 1) { // Qualified Equipment card
    openQualificationDashboard()
  }
}

const showAlert = (type: 'success' | 'warning' | 'error', message: string) => {
  alert.value = { type, message }
  setTimeout(() => {
    alert.value = null
  }, 5000)
}

// ==================== MOCK DATA GENERATION ====================

const generateMockHVACData = () => {
  const mockData = []
  for (let i = 0; i < 50; i++) {
    mockData.push({
      Record_ID: i,
      Time_stamp: new Date(Date.now() - i * 3600000).toISOString(),
      DP_Actual_Pa: 14 + Math.random() * 3,
      Temp_Actual_C: 20 + Math.random() * 2,
      RH_Actual_percent: 44 + Math.random() * 4,
      ACH_Actual: 18 + Math.random() * 4
    })
  }
  return mockData
}

const generateMockEquipmentData = () => {
  // This would be a comprehensive function to generate equipment data
  // Simplified for brevity
  return [
    {
      equipment_id: 'QC-HPLC-001',
      equipment_type: 'HPLC System',
      manufacturer: 'Agilent',
      model: '1260 Infinity II',
      serial_number: 'AG1260II-2023-001',
      department: 'Quality Control',
      area: 'QC Lab A',
      current_status: 'Qualified',
      risk_level: 'High',
      performance_score: 95,
      next_requal_due: '2025-12-15',
      days_to_due: 52,
      overdue_flag: false
    },
    // Add more equipment items...
  ]
}

// ==================== LIFECYCLE HOOKS ====================

onMounted(() => {
  // Initialize mock data
  hvacData.value = generateMockHVACData()
  equipment.value = generateMockEquipmentData()
  
  // Initialize change controls and CAPAs
  changeControls.value = [
    {
      id: 'CC-2025-001',
      changeType: 'PID Parameter Adjustment',
      description: 'DP PID tuning optimization',
      status: 'Under Review',
      priority: 'Medium',
      submittedBy: 'John Smith',
      submittedDate: '2025-10-01T10:00:00Z'
    }
  ]
  
  capas.value = [
    {
      id: 'CAPA-2025-001',
      type: 'Corrective',
      description: 'Address HVAC fluctuation',
      status: 'In Progress',
      priority: 'High',
      assignedTo: 'Engineering Team',
      dueDate: '2025-11-15'
    }
  ]
  
  console.log('CCS-eCTD Dashboard mounted successfully')
})

onUnmounted(() => {
  console.log('CCS-eCTD Dashboard unmounted')
})

// ==================== WATCHERS ====================

watch(activeDashboard, (newVal) => {
  console.log('Active dashboard changed to:', newVal)
})

watch(showQualificationDashboard, (newVal) => {
  console.log('Qualification dashboard visibility:', newVal)
})

</script>

<template>
  <div class="min-h-screen bg-gray-50">
    <!-- Header -->
    <div class="bg-white border-b sticky top-0 z-40 shadow-sm">
      <div class="max-w-7xl mx-auto px-6 py-4">
        <div class="flex items-center justify-between">
          <div class="flex items-center space-x-3">
            <div class="bg-blue-600 p-2 rounded-lg">
              <Shield :size="24" class="text-white" />
            </div>
            <div>
              <h1 class="text-xl font-bold text-gray-900">CCS-eCTD Framework</h1>
              <p class="text-sm text-gray-500">Computerized System Compliance Dashboard</p>
            </div>
          </div>
          
          <div class="flex items-center space-x-2">
            <button class="p-2 hover:bg-gray-100 rounded-lg transition-colors">
              <Bell :size="20" class="text-gray-600" />
            </button>
            <button class="p-2 hover:bg-gray-100 rounded-lg transition-colors">
              <Download :size="20" class="text-gray-600" />
            </button>
            <button class="p-2 hover:bg-gray-100 rounded-lg transition-colors">
              <Settings :size="20" class="text-gray-600" />
            </button>
          </div>
        </div>

        <!-- Breadcrumb -->
        <div v-if="activeDashboard" class="flex items-center space-x-2 mt-3 text-sm">
          <button
            v-for="(crumb, idx) in breadcrumb"
            :key="idx"
            @click="crumb.onClick"
            :class="[
              'transition-colors',
              idx === breadcrumb.length - 1
                ? 'text-blue-600 font-medium'
                : 'text-gray-600 hover:text-gray-900',
              !crumb.onClick ? 'cursor-default' : ''
            ]"
          >
            <ChevronRight v-if="idx > 0" :size="16" class="text-gray-400 inline" />
            {{ crumb.label }}
          </button>
        </div>
      </div>
    </div>

    <div class="max-w-7xl mx-auto px-6 py-8">
      <!-- Main Dashboard View -->
      <div v-if="activeView === 'main'">
        <!-- Main Dashboard Content -->
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <!-- Dashboard Cards -->
          <div 
            class="bg-white rounded-xl shadow-md p-6 cursor-pointer hover:shadow-lg transition-all transform hover:-translate-y-1"
            @click="navigateToDashboard('Environmental Monitoring')"
          >
            <div class="flex items-center justify-between mb-4">
              <div class="bg-green-100 p-3 rounded-lg">
                <Wind :size="24" class="text-green-600" />
              </div>
              <span class="text-2xl font-bold text-gray-900">94%</span>
            </div>
            <h3 class="text-lg font-semibold text-gray-900 mb-1">Environmental Monitoring</h3>
            <p class="text-sm text-gray-500">Cleanroom compliance tracking</p>
          </div>

          <div 
            class="bg-white rounded-xl shadow-md p-6 cursor-pointer hover:shadow-lg transition-all transform hover:-translate-y-1"
            @click="navigateToDashboard('HVAC Telemetry')"
          >
            <div class="flex items-center justify-between mb-4">
              <div class="bg-blue-100 p-3 rounded-lg">
                <Activity :size="24" class="text-blue-600" />
              </div>
              <span class="text-2xl font-bold text-gray-900">87%</span>
            </div>
            <h3 class="text-lg font-semibold text-gray-900 mb-1">HVAC Telemetry</h3>
            <p class="text-sm text-gray-500">Real-time system monitoring</p>
          </div>

          <div 
            class="bg-white rounded-xl shadow-md p-6 cursor-pointer hover:shadow-lg transition-all transform hover:-translate-y-1"
            @click="navigateToDashboard('Foundation Elements')"
          >
            <div class="flex items-center justify-between mb-4">
              <div class="bg-purple-100 p-3 rounded-lg">
                <Users :size="24" class="text-purple-600" />
              </div>
              <span class="text-2xl font-bold text-gray-900">88%</span>
            </div>
            <h3 class="text-lg font-semibold text-gray-900 mb-1">Foundation Elements</h3>
            <p class="text-sm text-gray-500">Personnel, QRM, Science</p>
          </div>

          <div 
            class="bg-white rounded-xl shadow-md p-6 cursor-pointer hover:shadow-lg transition-all transform hover:-translate-y-1"
            @click="navigateToDashboard('Validation of Controls')"
          >
            <div class="flex items-center justify-between mb-4">
              <div class="bg-green-100 p-3 rounded-lg">
                <CheckCircle :size="24" class="text-green-600" />
              </div>
              <span class="text-2xl font-bold text-gray-900">90%</span>
            </div>
            <h3 class="text-lg font-semibold text-gray-900 mb-1">Validation of Controls</h3>
            <p class="text-sm text-gray-500">Control system validation</p>
          </div>
        </div>
      </div>

      <!-- Validation of Controls Dashboard -->
      <div v-if="activeView === 'subdashboard' && activeDashboard === 'Validation of Controls'">
        <!-- Show Qualification Dashboard if active -->
        <div v-if="showQualificationDashboard">
          <div class="bg-white rounded-lg shadow-lg p-6">
            <div class="flex items-center justify-between mb-6">
              <h2 class="text-2xl font-bold text-gray-900">Qualification & Validation Dashboard</h2>
              <button 
                @click="closeQualificationDashboard"
                class="flex items-center gap-2 px-4 py-2 bg-gray-200 hover:bg-gray-300 rounded-lg transition-colors"
              >
                <ChevronRight :size="16" class="transform rotate-180" />
                <span>Back</span>
              </button>
            </div>

            <!-- Qualification Dashboard Tabs -->
            <div class="border-b mb-6">
              <div class="flex space-x-4">
                <button
                  v-for="tab in ['overview', 'equipment', 'maintenance', 'calibration', 'spareparts', 'consumables', 'trending', 'schedule']"
                  :key="tab"
                  @click="qualificationActiveTab = tab as QualificationTab"
                  :class="[
                    'px-4 py-2 font-medium transition-colors',
                    qualificationActiveTab === tab
                      ? 'text-blue-600 border-b-2 border-blue-600'
                      : 'text-gray-600 hover:text-gray-900'
                  ]"
                >
                  {{ tab.charAt(0).toUpperCase() + tab.slice(1) }}
                </button>
              </div>
            </div>

            <!-- Qualification Dashboard Content -->
            <div class="space-y-6">
              <!-- Overview Tab -->
              <div v-if="qualificationActiveTab === 'overview'">
                <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                  <div class="bg-green-50 rounded-lg p-4">
                    <div class="flex items-center justify-between">
                      <div>
                        <p class="text-sm text-gray-600">Qualified Equipment</p>
                        <p class="text-2xl font-bold text-green-600">{{ equipment.length }}</p>
                      </div>
                      <CheckCircle :size="32" class="text-green-600" />
                    </div>
                  </div>
                  <div class="bg-amber-50 rounded-lg p-4">
                    <div class="flex items-center justify-between">
                      <div>
                        <p class="text-sm text-gray-600">Due Soon</p>
                        <p class="text-2xl font-bold text-amber-600">3</p>
                      </div>
                      <AlertTriangle :size="32" class="text-amber-600" />
                    </div>
                  </div>
                  <div class="bg-blue-50 rounded-lg p-4">
                    <div class="flex items-center justify-between">
                      <div>
                        <p class="text-sm text-gray-600">Avg Performance</p>
                        <p class="text-2xl font-bold text-blue-600">95%</p>
                      </div>
                      <TrendingUp :size="32" class="text-blue-600" />
                    </div>
                  </div>
                </div>

                <!-- Equipment List -->
                <div class="bg-white border rounded-lg">
                  <div class="p-4 border-b">
                    <h3 class="text-lg font-semibold">Equipment List</h3>
                  </div>
                  <div class="overflow-x-auto">
                    <table class="w-full">
                      <thead class="bg-gray-50">
                        <tr>
                          <th class="px-4 py-2 text-left text-sm font-medium text-gray-700">Equipment ID</th>
                          <th class="px-4 py-2 text-left text-sm font-medium text-gray-700">Type</th>
                          <th class="px-4 py-2 text-left text-sm font-medium text-gray-700">Status</th>
                          <th class="px-4 py-2 text-left text-sm font-medium text-gray-700">Next Due</th>
                          <th class="px-4 py-2 text-left text-sm font-medium text-gray-700">Performance</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr v-for="eq in filteredEquipment" :key="eq.equipment_id" class="border-t hover:bg-gray-50">
                          <td class="px-4 py-3 text-sm font-medium">{{ eq.equipment_id }}</td>
                          <td class="px-4 py-3 text-sm">{{ eq.equipment_type }}</td>
                          <td class="px-4 py-3">
                            <span 
                              :class="[
                                'px-2 py-1 rounded-full text-xs font-medium',
                                eq.current_status === 'Qualified' ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800'
                              ]"
                            >
                              {{ eq.current_status }}
                            </span>
                          </td>
                          <td class="px-4 py-3 text-sm">{{ formatDate(eq.next_requal_due) }}</td>
                          <td class="px-4 py-3 text-sm">{{ eq.performance_score }}%</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              <!-- Equipment Details Tab -->
              <div v-if="qualificationActiveTab === 'equipment'">
                <div class="mb-4">
                  <div class="relative">
                    <Search :size="20" class="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
                    <input
                      v-model="searchTerm"
                      type="text"
                      placeholder="Search equipment..."
                      class="w-full pl-10 pr-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>

                <div class="bg-white border rounded-lg">
                  <div class="overflow-x-auto">
                    <table class="w-full">
                      <thead class="bg-gray-50">
                        <tr>
                          <th class="px-4 py-3 text-left text-sm font-medium text-gray-700">Equipment ID</th>
                          <th class="px-4 py-3 text-left text-sm font-medium text-gray-700">Type</th>
                          <th class="px-4 py-3 text-left text-sm font-medium text-gray-700">Manufacturer</th>
                          <th class="px-4 py-3 text-left text-sm font-medium text-gray-700">Model</th>
                          <th class="px-4 py-3 text-left text-sm font-medium text-gray-700">Department</th>
                          <th class="px-4 py-3 text-left text-sm font-medium text-gray-700">Status</th>
                          <th class="px-4 py-3 text-left text-sm font-medium text-gray-700">Risk Level</th>
                          <th class="px-4 py-3 text-left text-sm font-medium text-gray-700">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr v-for="eq in filteredEquipment" :key="eq.equipment_id" class="border-t hover:bg-gray-50">
                          <td class="px-4 py-3 text-sm font-medium text-blue-600">{{ eq.equipment_id }}</td>
                          <td class="px-4 py-3 text-sm">{{ eq.equipment_type }}</td>
                          <td class="px-4 py-3 text-sm">{{ eq.manufacturer }}</td>
                          <td class="px-4 py-3 text-sm">{{ eq.model }}</td>
                          <td class="px-4 py-3 text-sm">{{ eq.department }}</td>
                          <td class="px-4 py-3">
                            <span 
                              :class="[
                                'px-2 py-1 rounded-full text-xs font-medium',
                                eq.current_status === 'Qualified' ? 'bg-green-100 text-green-800' :
                                eq.current_status === 'Pending' ? 'bg-amber-100 text-amber-800' :
                                'bg-red-100 text-red-800'
                              ]"
                            >
                              {{ eq.current_status }}
                            </span>
                          </td>
                          <td class="px-4 py-3">
                            <span 
                              :class="[
                                'px-2 py-1 rounded-full text-xs font-medium',
                                eq.risk_level === 'High' ? 'bg-red-100 text-red-800' :
                                eq.risk_level === 'Medium' ? 'bg-amber-100 text-amber-800' :
                                'bg-green-100 text-green-800'
                              ]"
                            >
                              {{ eq.risk_level }}
                            </span>
                          </td>
                          <td class="px-4 py-3">
                            <button 
                              class="text-blue-600 hover:text-blue-800 mr-2"
                              @click="selectedEquipment = eq; showModal = true"
                            >
                              <Eye :size="16" />
                            </button>
                            <button class="text-gray-600 hover:text-gray-800">
                              <Edit :size="16" />
                            </button>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              <!-- Other tabs would follow similar structure -->
              <div v-if="qualificationActiveTab === 'maintenance'">
                <div class="text-center py-12 text-gray-500">
                  <Wrench :size="48" class="mx-auto mb-4 text-gray-400" />
                  <p>Maintenance & Service tab content</p>
                </div>
              </div>

              <div v-if="qualificationActiveTab === 'calibration'">
                <div class="text-center py-12 text-gray-500">
                  <Gauge :size="48" class="mx-auto mb-4 text-gray-400" />
                  <p>Calibration tab content</p>
                </div>
              </div>

              <div v-if="qualificationActiveTab === 'spareparts'">
                <div class="text-center py-12 text-gray-500">
                  <Package :size="48" class="mx-auto mb-4 text-gray-400" />
                  <p>Spare Parts tab content</p>
                </div>
              </div>

              <div v-if="qualificationActiveTab === 'consumables'">
                <div class="text-center py-12 text-gray-500">
                  <ShoppingCart :size="48" class="mx-auto mb-4 text-gray-400" />
                  <p>Consumables tab content</p>
                </div>
              </div>

              <div v-if="qualificationActiveTab === 'trending'">
                <div class="text-center py-12 text-gray-500">
                  <TrendingUp :size="48" class="mx-auto mb-4 text-gray-400" />
                  <p>Trending tab content</p>
                </div>
              </div>

              <div v-if="qualificationActiveTab === 'schedule'">
                <div class="text-center py-12 text-gray-500">
                  <Calendar :size="48" class="mx-auto mb-4 text-gray-400" />
                  <p>Schedule tab content</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Normal Validation of Controls View -->
        <div v-else>
          <div class="space-y-6">
            <!-- Validation Header -->
            <div class="bg-gradient-to-r from-green-500 to-green-600 rounded-xl p-6 text-white shadow-lg">
              <div class="flex items-center justify-between mb-4">
                <div class="flex-1">
                  <h2 class="text-2xl font-bold">Validation of Controls</h2>
                  <p class="text-sm text-green-100 mt-1">Overall Completion: 90%</p>
                </div>
                <div class="flex gap-2">
                  <div class="bg-white bg-opacity-20 px-3 py-1 rounded-full text-sm font-medium">
                    CAPAs: {{ capas.length }}
                  </div>
                  <div class="bg-white bg-opacity-20 px-3 py-1 rounded-full text-sm font-medium">
                    Changes: {{ changeControls.length }}
                  </div>
                </div>
              </div>
              
              <!-- Validation Cards -->
              <div class="grid grid-cols-4 gap-4">
                <div
                  v-for="(item, idx) in validationItems"
                  :key="idx"
                  :class="[
                    'bg-white bg-opacity-20 backdrop-blur-sm rounded-lg p-4',
                    item.clickable ? 'cursor-pointer hover:bg-opacity-30 transition-all' : ''
                  ]"
                  @click="item.clickable ? handleValidationCardClick(idx) : null"
                >
                  <div class="mb-2">
                    <component :is="item.icon" :size="20" class="mb-2" />
                  </div>
                  <p class="text-xs font-medium mb-3">{{ item.name }}</p>
                  <div class="flex items-center justify-between">
                    <div class="w-full bg-green-400 rounded-full h-2 mr-2">
                      <div 
                        class="bg-white rounded-full h-2"
                        :style="{ width: `${item.percentage}%` }"
                      />
                    </div>
                    <span class="text-xs font-semibold whitespace-nowrap">{{ item.percentage }}%</span>
                  </div>
                </div>
              </div>
            </div>

            <!-- Validation Tabs -->
            <div class="bg-white rounded-lg shadow">
              <div class="border-b">
                <div class="flex">
                  <button
                    v-for="tab in ['overview', 'pid', 'trending', 'changecontrol', 'capa', 'spcchart']"
                    :key="tab"
                    @click="validationActiveTab = tab as ValidationTab"
                    :class="[
                      'px-6 py-3 font-medium transition',
                      validationActiveTab === tab
                        ? 'text-blue-600 border-b-2 border-blue-600'
                        : 'text-gray-600 hover:text-gray-900'
                    ]"
                  >
                    {{ tab.toUpperCase() }}
                  </button>
                </div>
              </div>

              <div class="p-6">
                <!-- Tab Content -->
                <div v-if="validationActiveTab === 'overview'">
                  <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div class="bg-gray-50 rounded-lg p-4">
                      <h4 class="font-semibold mb-4">HVAC System Status</h4>
                      <div class="space-y-3">
                        <div class="flex justify-between items-center">
                          <span class="text-sm">Differential Pressure</span>
                          <span class="text-sm font-medium text-green-600">In Range</span>
                        </div>
                        <div class="flex justify-between items-center">
                          <span class="text-sm">Temperature</span>
                          <span class="text-sm font-medium text-green-600">In Range</span>
                        </div>
                        <div class="flex justify-between items-center">
                          <span class="text-sm">Relative Humidity</span>
                          <span class="text-sm font-medium text-green-600">In Range</span>
                        </div>
                      </div>
                    </div>

                    <div class="bg-gray-50 rounded-lg p-4">
                      <h4 class="font-semibold mb-4">Recent Changes</h4>
                      <div class="space-y-2">
                        <div v-for="change in changeControls.slice(0, 3)" :key="change.id" class="text-sm">
                          <p class="font-medium">{{ change.id }}</p>
                          <p class="text-gray-600">{{ change.description }}</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div v-if="validationActiveTab !== 'overview'" class="text-center py-12 text-gray-500">
                  <Activity :size="48" class="mx-auto mb-4 text-gray-400" />
                  <p>{{ validationActiveTab.toUpperCase() }} tab content</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Other subdashboards would follow similar structure -->
      <div v-if="activeView === 'subdashboard' && activeDashboard !== 'Validation of Controls'">
        <div class="text-center py-12">
          <Activity :size="64" class="mx-auto mb-4 text-gray-400" />
          <h3 class="text-xl font-semibold text-gray-700 mb-2">{{ activeDashboard }}</h3>
          <p class="text-gray-500">Dashboard content will be displayed here</p>
        </div>
      </div>
    </div>

    <!-- Back to Main Button -->
    <div v-if="activeDashboard" class="fixed bottom-8 right-8">
      <button
        @click="navigateToMain"
        class="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-full shadow-lg flex items-center space-x-2 transition-all transform hover:scale-105"
      >
        <Home :size="20" />
        <span class="font-medium">Back to Main Dashboard</span>
      </button>
    </div>

    <!-- Alert Notification -->
    <transition
      enter-active-class="transition ease-out duration-300"
      enter-from-class="transform translate-y-2 opacity-0"
      enter-to-class="transform translate-y-0 opacity-100"
      leave-active-class="transition ease-in duration-200"
      leave-from-class="transform translate-y-0 opacity-100"
      leave-to-class="transform translate-y-2 opacity-0"
    >
      <div
        v-if="alert"
        :class="[
          'fixed top-20 right-6 px-6 py-4 rounded-lg shadow-lg flex items-center space-x-3 max-w-md',
          alert.type === 'success' ? 'bg-green-50 border border-green-200' :
          alert.type === 'warning' ? 'bg-amber-50 border border-amber-200' :
          'bg-red-50 border border-red-200'
        ]"
      >
        <component
          :is="alert.type === 'success' ? CheckCircle : alert.type === 'warning' ? AlertTriangle : AlertCircle"
          :size="20"
          :class="[
            alert.type === 'success' ? 'text-green-600' :
            alert.type === 'warning' ? 'text-amber-600' :
            'text-red-600'
          ]"
        />
        <p :class="[
          'flex-1 text-sm font-medium',
          alert.type === 'success' ? 'text-green-800' :
          alert.type === 'warning' ? 'text-amber-800' :
          'text-red-800'
        ]">
          {{ alert.message }}
        </p>
        <button @click="alert = null" class="text-gray-400 hover:text-gray-600">
          <X :size="16" />
        </button>
      </div>
    </transition>

    <!-- Equipment Detail Modal -->
    <transition
      enter-active-class="transition ease-out duration-300"
      enter-from-class="opacity-0"
      enter-to-class="opacity-100"
      leave-active-class="transition ease-in duration-200"
      leave-from-class="opacity-100"
      leave-to-class="opacity-0"
    >
      <div
        v-if="showModal && selectedEquipment"
        class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50"
        @click="showModal = false"
      >
        <div
          class="bg-white rounded-lg shadow-xl max-w-4xl w-full mx-4 max-h-[90vh] overflow-y-auto"
          @click.stop
        >
          <div class="sticky top-0 bg-white border-b px-6 py-4 flex items-center justify-between">
            <h3 class="text-xl font-bold">Equipment Details: {{ selectedEquipment.equipment_id }}</h3>
            <button @click="showModal = false" class="text-gray-400 hover:text-gray-600">
              <X :size="24" />
            </button>
          </div>
          
          <div class="p-6">
            <div class="grid grid-cols-2 gap-4">
              <div>
                <p class="text-sm text-gray-600">Equipment Type</p>
                <p class="font-medium">{{ selectedEquipment.equipment_type }}</p>
              </div>
              <div>
                <p class="text-sm text-gray-600">Manufacturer</p>
                <p class="font-medium">{{ selectedEquipment.manufacturer }}</p>
              </div>
              <div>
                <p class="text-sm text-gray-600">Model</p>
                <p class="font-medium">{{ selectedEquipment.model }}</p>
              </div>
              <div>
                <p class="text-sm text-gray-600">Serial Number</p>
                <p class="font-medium">{{ selectedEquipment.serial_number || 'N/A' }}</p>
              </div>
              <div>
                <p class="text-sm text-gray-600">Department</p>
                <p class="font-medium">{{ selectedEquipment.department }}</p>
              </div>
              <div>
                <p class="text-sm text-gray-600">Area</p>
                <p class="font-medium">{{ selectedEquipment.area }}</p>
              </div>
              <div>
                <p class="text-sm text-gray-600">Current Status</p>
                <span 
                  :class="[
                    'inline-block px-2 py-1 rounded-full text-xs font-medium',
                    selectedEquipment.current_status === 'Qualified' ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800'
                  ]"
                >
                  {{ selectedEquipment.current_status }}
                </span>
              </div>
              <div>
                <p class="text-sm text-gray-600">Risk Level</p>
                <span 
                  :class="[
                    'inline-block px-2 py-1 rounded-full text-xs font-medium',
                    selectedEquipment.risk_level === 'High' ? 'bg-red-100 text-red-800' :
                    selectedEquipment.risk_level === 'Medium' ? 'bg-amber-100 text-amber-800' :
                    'bg-green-100 text-green-800'
                  ]"
                >
                  {{ selectedEquipment.risk_level }}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </transition>
  </div>
</template>

<style scoped>
/* Custom styles if needed beyond Tailwind */
</style>
