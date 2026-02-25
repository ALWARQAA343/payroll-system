import React, { useState, useEffect } from 'react';
import { 
  Users, 
  DollarSign, 
  TrendingUp, 
  History, 
  PlusCircle, 
  CheckCircle2, 
  AlertCircle,
  ArrowRight,
  Wallet,
  Receipt,
  UserPlus,
  Edit2,
  X,
  Download,
  BarChart3,
  ListTodo,
  Trash2,
  Eye
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  Cell
} from 'recharts';

const API_BASE = '/api';

interface Staff {
  id: number;
  name: string;
  basic_salary: number;
  commission_pct: number;
  start_date: string;
  earnedCommission: number;
  totalAdvances: number;
  totalFines: number;
  netPayable: number;
  isPaid?: boolean;
  paidAmount?: number;
}

interface PaymentRecord {
  id: number;
  staff_name: string;
  amount: number;
  month: string;
  year: number;
  date: string;
}

export default function App() {
  const [payroll, setPayroll] = useState<Staff[]>([]);
  const [history, setHistory] = useState<PaymentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdvanceForm, setShowAdvanceForm] = useState(false);
  const [showIncomeForm, setShowIncomeForm] = useState(false);
  const [showStaffForm, setShowStaffForm] = useState(false);
  const [showEditSalaryForm, setShowEditSalaryForm] = useState(false);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'history' | 'analytics' | 'records'>('dashboard');
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [stats, setStats] = useState<any[]>([]);
  const [records, setRecords] = useState<{ advances: any[], fines: any[], income: any[] }>({ advances: [], fines: [], income: [] });
  const [selectedStaffProfile, setSelectedStaffProfile] = useState<Staff | null>(null);
  const [staffHistory, setStaffHistory] = useState<{ history: any[], advances: any[], fines: any[] }>({ history: [], advances: [], fines: [] });

  const [formData, setFormData] = useState({
    staffId: '',
    amount: '',
    date: new Date().toISOString().split('T')[0],
    type: 'advance' // or 'income'
  });

  const [staffFormData, setStaffFormData] = useState({
    name: '',
    basic_salary: '',
    commission_pct: '',
    start_date: new Date().toISOString().split('T')[0]
  });

  const [editSalaryData, setEditSalaryData] = useState({
    staffId: '',
    name: '',
    newSalary: '',
    newCommission: ''
  });

  const fetchData = async () => {
    try {
      const [payrollRes, historyRes, statsRes, recordsRes] = await Promise.all([
        fetch(`${API_BASE}/payroll?month=${selectedMonth}&year=${selectedYear}`),
        fetch(`${API_BASE}/history`),
        fetch(`${API_BASE}/stats`),
        fetch(`${API_BASE}/records`)
      ]);
      const payrollData = await payrollRes.json();
      const historyData = await historyRes.json();
      const statsData = await statsRes.json();
      const recordsData = await recordsRes.json();
      setPayroll(payrollData);
      setHistory(historyData);
      setStats(statsData);
      setRecords(recordsData);
    } catch (error) {
      console.error("Error fetching data:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [selectedMonth, selectedYear]);

  useEffect(() => {
    const fetchStaffHistory = async () => {
      if (!selectedStaffProfile) return;
      try {
        const res = await fetch(`${API_BASE}/staff/${selectedStaffProfile.id}/history`);
        const data = await res.json();
        setStaffHistory(data);
      } catch (error) {
        console.error("Error fetching staff history:", error);
      }
    };
    fetchStaffHistory();
  }, [selectedStaffProfile]);

  const handleAction = async (e: React.FormEvent) => {
    e.preventDefault();
    const endpoint = formData.type === 'advance' ? `${API_BASE}/advances` : `${API_BASE}/income`;
    const payload = formData.type === 'advance' 
      ? { staffId: parseInt(formData.staffId), amount: parseFloat(formData.amount), date: formData.date }
      : { staffName: payroll.find(s => s.id === parseInt(formData.staffId))?.name, amount: parseFloat(formData.amount) };

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        fetchData();
        setShowAdvanceForm(false);
        setShowIncomeForm(false);
        setFormData({ staffId: '', amount: '', date: new Date().toISOString().split('T')[0], type: 'advance' });
      }
    } catch (error) {
      console.error("Action error:", error);
    }
  };

  const handleRemoveStaff = async (id: number, name: string) => {
    const pin = prompt(`Enter PIN to remove ${name}:`);
    if (pin !== '0000') {
      alert('Incorrect PIN');
      return;
    }
    if (!confirm(`Are you sure you want to remove ${name}? This will delete all their records permanently.`)) return;
    try {
      const res = await fetch(`${API_BASE}/staff/${id}`, { method: 'DELETE' });
      if (res.ok) fetchData();
    } catch (error) {
      console.error("Remove staff error:", error);
    }
  };

  const handleResetSystem = async () => {
    const pin = prompt('Enter PIN to RESET SYSTEM (This will delete all data!):');
    if (pin !== '0000') {
      alert('Incorrect PIN');
      return;
    }
    if (!confirm('CRITICAL: This will delete ALL staff and history. Only Ashraful Ovi will remain. Continue?')) return;
    
    try {
      const res = await fetch(`${API_BASE}/reset`, { method: 'POST' });
      if (res.ok) {
        const data = await res.json();
        alert(data.message);
        fetchData();
      }
    } catch (error) {
      console.error("Reset system error:", error);
    }
  };

  const handleExport = async () => {
    try {
      const res = await fetch(`${API_BASE}/export`);
      if (res.ok) {
        const data = await res.json();
        if (data.length === 0) {
          alert('No data to export');
          return;
        }

        const headers = ['Date', 'Staff Name', 'Month', 'Year', 'Net Total'];
        const csvContent = [
          headers.join(','),
          ...data.map((row: any) => [
            new Date(row.payment_date).toLocaleDateString(),
            `"${row.staff_name}"`,
            row.month,
            row.year,
            row.net_payable
          ].join(','))
        ].join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', `payroll_export_${new Date().toISOString().split('T')[0]}.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }
    } catch (error) {
      console.error("Export error:", error);
    }
  };

  const handleDeleteRecord = async (type: string, id: number) => {
    if (!confirm('Are you sure you want to delete this record?')) return;
    try {
      const res = await fetch(`${API_BASE}/records/${type}/${id}`, { method: 'DELETE' });
      if (res.ok) {
        fetchData();
      }
    } catch (error) {
      console.error("Delete record error:", error);
    }
  };

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch(`${API_BASE}/staff`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: staffFormData.name,
          basic_salary: parseFloat(staffFormData.basic_salary),
          commission_pct: parseFloat(staffFormData.commission_pct) / 100,
          start_date: staffFormData.start_date
        })
      });
      if (res.ok) {
        fetchData();
        setShowStaffForm(false);
        setStaffFormData({ name: '', basic_salary: '', commission_pct: '', start_date: new Date().toISOString().split('T')[0] });
      } else {
        const err = await res.json();
        alert(err.error || "Failed to add staff");
      }
    } catch (error) {
      console.error("Add staff error:", error);
    }
  };

  const handleEditStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    const pin = prompt('Enter PIN to update staff profile:');
    if (pin !== '0000') {
      alert('Incorrect PIN');
      return;
    }
    try {
      const res = await fetch(`${API_BASE}/staff/${editSalaryData.staffId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          basic_salary: parseFloat(editSalaryData.newSalary),
          commission_pct: parseFloat(editSalaryData.newCommission) / 100
        })
      });
      if (res.ok) {
        fetchData();
        setShowEditSalaryForm(false);
      }
    } catch (error) {
      console.error("Edit staff error:", error);
    }
  };

  const paySalary = async (staff: Staff) => {
    if (!confirm(`Are you sure you want to pay ${staff.name} their net salary of AED ${staff.netPayable.toFixed(2)}?`)) return;

    try {
      const res = await fetch(`${API_BASE}/pay-salary`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          staffId: staff.id, 
          amount: staff.netPayable,
          month: new Date(selectedYear, selectedMonth - 1).toLocaleString('default', { month: 'long' }),
          year: selectedYear
        })
      });
      if (res.ok) {
        fetchData();
      }
    } catch (error) {
      console.error("Payment error:", error);
    }
  };

  const totalPayout = payroll.reduce((acc, curr) => acc + curr.netPayable, 0);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f5f5f5] flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-zinc-900"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f5f5f5] text-zinc-900 font-sans pb-20">
      {/* Header */}
      <header className="bg-white border-b border-zinc-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="bg-zinc-900 p-1.5 rounded-lg">
              <Wallet className="w-5 h-5 text-white" />
            </div>
            <h1 className="text-xl font-semibold tracking-tight">Payroll Pro</h1>
          </div>
          
          <div className="flex items-center gap-3">
            <div className="flex items-center bg-zinc-100 rounded-xl p-1">
              <select 
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(parseInt(e.target.value))}
                className="bg-transparent text-xs font-bold px-2 py-1 focus:outline-none cursor-pointer"
              >
                {Array.from({ length: 12 }, (_, i) => (
                  <option key={i + 1} value={i + 1}>
                    {new Date(0, i).toLocaleString('default', { month: 'short' })}
                  </option>
                ))}
              </select>
              <select 
                value={selectedYear}
                onChange={(e) => setSelectedYear(parseInt(e.target.value))}
                className="bg-transparent text-xs font-bold px-2 py-1 focus:outline-none cursor-pointer border-l border-zinc-200"
              >
                {[2024, 2025, 2026, 2027].map(y => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </div>

            <nav className="flex gap-1 bg-zinc-100 p-1 rounded-xl">
            <button 
              onClick={() => setActiveTab('dashboard')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${activeTab === 'dashboard' ? 'bg-white shadow-sm text-zinc-900' : 'text-zinc-500 hover:text-zinc-700'}`}
            >
              Dashboard
            </button>
            <button 
              onClick={() => setActiveTab('analytics')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${activeTab === 'analytics' ? 'bg-white shadow-sm text-zinc-900' : 'text-zinc-500 hover:text-zinc-700'}`}
            >
              Analytics
            </button>
            <button 
              onClick={() => setActiveTab('records')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${activeTab === 'records' ? 'bg-white shadow-sm text-zinc-900' : 'text-zinc-500 hover:text-zinc-700'}`}
            >
              Records
            </button>
            <button 
              onClick={() => setActiveTab('history')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${activeTab === 'history' ? 'bg-white shadow-sm text-zinc-900' : 'text-zinc-500 hover:text-zinc-700'}`}
            >
              History
            </button>
          </nav>
          <button 
            onClick={handleExport}
            className="flex items-center gap-2 px-4 py-1.5 bg-zinc-900 text-white rounded-xl text-sm font-medium hover:bg-zinc-800 transition-all shadow-sm ml-2"
          >
            <Download className="w-4 h-4" /> Export
          </button>
        </div>
      </div>
    </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {activeTab === 'dashboard' ? (
          <>
            {/* Summary Section */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white p-6 rounded-2xl border border-zinc-200 shadow-sm"
              >
                <div className="flex items-center justify-between mb-4">
                  <div className="p-2 bg-emerald-50 rounded-lg">
                    <TrendingUp className="w-5 h-5 text-emerald-600" />
                  </div>
                  <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">Total Monthly Payout</span>
                </div>
                <div className="text-2xl font-light tracking-tight">AED {totalPayout.toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
                <p className="text-xs text-zinc-500 mt-2">Estimated for current cycle</p>
              </motion.div>

              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
                className="bg-white p-6 rounded-2xl border border-zinc-200 shadow-sm"
              >
                <div className="flex items-center justify-between mb-4">
                  <div className="p-2 bg-zinc-100 rounded-lg">
                    <Users className="w-5 h-5 text-zinc-600" />
                  </div>
                  <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">Active Staff</span>
                </div>
                <div className="text-2xl font-light tracking-tight">{payroll.length}</div>
                <p className="text-xs text-zinc-500 mt-2">All departments</p>
              </motion.div>

              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="bg-white p-6 rounded-2xl border border-zinc-200 shadow-sm flex flex-col justify-center gap-3"
              >
                <button 
                  onClick={() => { setShowAdvanceForm(true); setFormData(f => ({ ...f, type: 'advance' })); }}
                  className="w-full py-2 bg-zinc-900 text-white rounded-xl text-xs font-medium hover:bg-zinc-800 transition-colors flex items-center justify-center gap-2"
                >
                  <PlusCircle className="w-4 h-4" /> Add Advance
                </button>
                <button 
                  onClick={() => { setShowIncomeForm(true); setFormData(f => ({ ...f, type: 'income' })); }}
                  className="w-full py-2 bg-white border border-zinc-200 text-zinc-900 rounded-xl text-xs font-medium hover:bg-zinc-50 transition-colors flex items-center justify-center gap-2"
                >
                  <Receipt className="w-4 h-4" /> Log Shop Income
                </button>
              </motion.div>

              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
                className="bg-white p-6 rounded-2xl border border-zinc-200 shadow-sm flex flex-col justify-center gap-3"
              >
                <button 
                  onClick={() => setShowStaffForm(true)}
                  className="w-full py-2 bg-emerald-600 text-white rounded-xl text-xs font-medium hover:bg-emerald-700 transition-colors flex items-center justify-center gap-2"
                >
                  <UserPlus className="w-4 h-4" /> New Employee
                </button>
                <button 
                  onClick={handleResetSystem}
                  className="w-full py-2 bg-rose-50 text-rose-600 border border-rose-100 rounded-xl text-xs font-medium hover:bg-rose-100 transition-colors flex items-center justify-center gap-2"
                >
                  <X className="w-4 h-4" /> Reset System
                </button>
                <div className="text-[10px] text-center text-zinc-400 uppercase font-bold tracking-widest">Management</div>
              </motion.div>
            </div>

            {/* Staff Cards Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {payroll.map((staff, idx) => (
                <motion.div
                  key={staff.id}
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: idx * 0.05 }}
                  className="bg-white rounded-2xl border border-zinc-200 shadow-sm overflow-hidden flex flex-col"
                >
                  <div className="p-6 border-b border-zinc-100">
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <h3 className="text-lg font-semibold text-zinc-900">{staff.name}</h3>
                        <p className="text-xs text-zinc-500 uppercase tracking-widest font-medium">Staff ID: #{staff.id.toString().padStart(3, '0')}</p>
                        <p className="text-[10px] text-zinc-400 font-medium mt-1">Started: {staff.start_date ? new Date(staff.start_date).toLocaleDateString() : 'N/A'}</p>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        <div className="bg-zinc-50 px-2 py-1 rounded text-[10px] font-bold text-zinc-400 uppercase">
                          {(staff.commission_pct * 100).toFixed(0)}% Comm.
                        </div>
                        <button 
                          onClick={() => setSelectedStaffProfile(staff)}
                          className="p-1.5 text-zinc-400 hover:text-zinc-900 transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button 
                          onClick={() => {
                            setEditSalaryData({ 
                              staffId: staff.id.toString(), 
                              name: staff.name, 
                              newSalary: staff.basic_salary.toString(),
                              newCommission: (staff.commission_pct * 100).toString()
                            });
                            setShowEditSalaryForm(true);
                          }}
                          className="p-1.5 text-zinc-400 hover:text-zinc-900 transition-colors"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button 
                          onClick={() => handleRemoveStaff(staff.id, staff.name)}
                          className="p-1.5 text-zinc-400 hover:text-rose-600 transition-colors"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    
                    <div className="space-y-3">
                      <div className="flex justify-between text-sm">
                        <span className="text-zinc-500">Basic Salary</span>
                        <span className="font-medium">AED {staff.basic_salary.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-zinc-500">Earned Commission</span>
                        <span className="font-medium text-emerald-600">+AED {staff.earnedCommission.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-zinc-500">Advances</span>
                        <span className="font-medium text-amber-600">-AED {staff.totalAdvances.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-zinc-500">Fines / Deductions</span>
                        <span className="font-medium text-rose-600">-AED {staff.totalFines.toFixed(2)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="p-6 bg-zinc-50 mt-auto">
                    <div className="flex justify-between items-center mb-6">
                      <span className="text-xs font-bold text-zinc-400 uppercase tracking-widest">
                        {staff.isPaid ? 'Amount Paid' : 'Net Payable'}
                      </span>
                      <span className={`text-2xl font-light tracking-tight ${staff.isPaid ? 'text-emerald-600' : ''}`}>
                        AED {(staff.isPaid ? staff.paidAmount : staff.netPayable)?.toFixed(2)}
                      </span>
                    </div>
                    {staff.isPaid ? (
                      <div className="w-full py-3 bg-emerald-50 text-emerald-700 rounded-xl text-sm font-bold flex items-center justify-center gap-2 border border-emerald-100">
                        <CheckCircle2 className="w-4 h-4" /> Paid for {new Date(selectedYear, selectedMonth - 1).toLocaleString('default', { month: 'short' })}
                      </div>
                    ) : (
                      <button 
                        onClick={() => paySalary(staff)}
                        disabled={staff.netPayable <= 0}
                        className={`w-full py-3 rounded-xl text-sm font-semibold transition-all flex items-center justify-center gap-2 ${
                          staff.netPayable > 0 
                          ? 'bg-zinc-900 text-white hover:bg-zinc-800 shadow-lg shadow-zinc-200' 
                          : 'bg-zinc-200 text-zinc-400 cursor-not-allowed'
                        }`}
                      >
                        <CheckCircle2 className="w-4 h-4" /> Pay Salary
                      </button>
                    )}
                  </div>
                </motion.div>
              ))}
            </div>
          </>
        ) : activeTab === 'analytics' ? (
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white p-8 rounded-2xl border border-zinc-200 shadow-sm"
          >
            <h2 className="text-xl font-semibold mb-8 flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-zinc-400" /> Monthly Payout Trends
            </h2>
            <div className="h-[400px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={[...stats].reverse()}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                  <XAxis 
                    dataKey="month" 
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 12, fill: '#888' }}
                    tickFormatter={(val) => val.substring(0, 3)}
                  />
                  <YAxis 
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 12, fill: '#888' }}
                    tickFormatter={(val) => `AED ${val}`}
                  />
                  <Tooltip 
                    cursor={{ fill: '#f8f8f8' }}
                    contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                  />
                  <Bar dataKey="total" radius={[4, 4, 0, 0]}>
                    {stats.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={index === 0 ? '#18181b' : '#e4e4e7'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </motion.div>
        ) : activeTab === 'records' ? (
          <div className="space-y-8">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="bg-white rounded-2xl border border-zinc-200 shadow-sm overflow-hidden"
            >
              <div className="p-6 border-b border-zinc-100 flex justify-between items-center">
                <h2 className="text-lg font-semibold flex items-center gap-2">
                  <ListTodo className="w-5 h-5 text-zinc-400" /> Transaction Records
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="bg-zinc-50 text-[10px] uppercase tracking-widest font-bold text-zinc-400">
                      <th className="px-6 py-4">Date</th>
                      <th className="px-6 py-4">Staff / Description</th>
                      <th className="px-6 py-4">Type</th>
                      <th className="px-6 py-4 text-right">Amount</th>
                      <th className="px-6 py-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {[...records.advances, ...records.fines, ...records.income]
                      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
                      .map((record, idx) => (
                        <tr key={`${record.type}-${record.id}-${idx}`} className="hover:bg-zinc-50 transition-colors">
                          <td className="px-6 py-4 text-sm text-zinc-500">
                            {new Date(record.date).toLocaleDateString()}
                          </td>
                          <td className="px-6 py-4 text-sm font-medium text-zinc-900">
                            {record.staff_name || 'Shop Income'}
                          </td>
                          <td className="px-6 py-4">
                            <span className={`text-[10px] font-bold uppercase px-2 py-1 rounded ${
                              record.type === 'advance' ? 'bg-amber-50 text-amber-600' :
                              record.type === 'fine' ? 'bg-rose-50 text-rose-600' :
                              'bg-emerald-50 text-emerald-600'
                            }`}>
                              {record.type}
                            </span>
                          </td>
                          <td className={`px-6 py-4 text-sm font-mono font-medium text-right ${
                            record.type === 'income' ? 'text-emerald-600' : 'text-zinc-900'
                          }`}>
                            AED {record.amount.toFixed(2)}
                          </td>
                          <td className="px-6 py-4 text-right">
                            <button 
                              onClick={() => handleDeleteRecord(record.type, record.id)}
                              className="p-1.5 text-zinc-400 hover:text-rose-600 transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </motion.div>
          </div>
        ) : (
          /* History View */
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="bg-white rounded-2xl border border-zinc-200 shadow-sm overflow-hidden"
          >
            <div className="p-6 border-b border-zinc-100 flex justify-between items-center">
              <h2 className="text-lg font-semibold flex items-center gap-2">
                <History className="w-5 h-5 text-zinc-400" /> Payment History
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-zinc-50 text-[10px] uppercase tracking-widest font-bold text-zinc-400">
                    <th className="px-6 py-4">Date</th>
                    <th className="px-6 py-4">Staff Name</th>
                    <th className="px-6 py-4">Period</th>
                    <th className="px-6 py-4 text-right">Amount Paid</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {history.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-6 py-12 text-center text-zinc-400 italic text-sm">No payment records found</td>
                    </tr>
                  ) : (
                    history.map((record) => (
                      <tr key={record.id} className="hover:bg-zinc-50 transition-colors">
                        <td className="px-6 py-4 text-sm text-zinc-500">
                          {new Date(record.date).toLocaleDateString()}
                        </td>
                        <td className="px-6 py-4 text-sm font-medium text-zinc-900">
                          {record.staff_name}
                        </td>
                        <td className="px-6 py-4 text-sm text-zinc-500">
                          {record.month} {record.year}
                        </td>
                        <td className="px-6 py-4 text-sm font-mono font-medium text-right text-emerald-600">
                          AED {record.amount.toFixed(2)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </motion.div>
        )}
      </main>

      {/* Modals */}
      <AnimatePresence>
        {(showAdvanceForm || showIncomeForm || showStaffForm || showEditSalaryForm) && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => { 
                setShowAdvanceForm(false); 
                setShowIncomeForm(false); 
                setShowStaffForm(false);
                setShowEditSalaryForm(false);
              }}
              className="absolute inset-0 bg-zinc-900/40 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden"
            >
              <div className="p-8">
                {showStaffForm ? (
                  <>
                    <div className="flex justify-between items-start mb-6">
                      <div>
                        <h2 className="text-2xl font-semibold tracking-tight">Add New Employee</h2>
                        <p className="text-sm text-zinc-500 mt-1">Onboard a new staff member to the system.</p>
                      </div>
                      <button onClick={() => setShowStaffForm(false)} className="p-2 hover:bg-zinc-100 rounded-full transition-colors">
                        <X className="w-5 h-5 text-zinc-400" />
                      </button>
                    </div>
                    <form onSubmit={handleAddStaff} className="space-y-6">
                      <div>
                        <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-2">Full Name</label>
                        <input 
                          required
                          type="text"
                          placeholder="e.g. John Doe"
                          value={staffFormData.name}
                          onChange={(e) => setStaffFormData({ ...staffFormData, name: e.target.value })}
                          className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900 transition-all"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-2">Basic Salary (AED)</label>
                          <input 
                            required
                            type="number"
                            placeholder="0.00"
                            value={staffFormData.basic_salary}
                            onChange={(e) => setStaffFormData({ ...staffFormData, basic_salary: e.target.value })}
                            className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900 transition-all"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-2">Commission (%)</label>
                          <input 
                            required
                            type="number"
                            placeholder="e.g. 10"
                            value={staffFormData.commission_pct}
                            onChange={(e) => setStaffFormData({ ...staffFormData, commission_pct: e.target.value })}
                            className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900 transition-all"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-2">Work Start Date</label>
                        <input 
                          required
                          type="date"
                          value={staffFormData.start_date}
                          onChange={(e) => setStaffFormData({ ...staffFormData, start_date: e.target.value })}
                          className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900 transition-all"
                        />
                      </div>
                      <button type="submit" className="w-full py-3 bg-zinc-900 text-white rounded-xl text-sm font-medium hover:bg-zinc-800 transition-colors shadow-lg shadow-zinc-200">
                        Create Employee Profile
                      </button>
                    </form>
                  </>
                ) : showEditSalaryForm ? (
                  <>
                    <div className="flex justify-between items-start mb-6">
                      <div>
                        <h2 className="text-2xl font-semibold tracking-tight">Edit Profile</h2>
                        <p className="text-sm text-zinc-500 mt-1">Update details for {editSalaryData.name}.</p>
                      </div>
                      <button onClick={() => setShowEditSalaryForm(false)} className="p-2 hover:bg-zinc-100 rounded-full transition-colors">
                        <X className="w-5 h-5 text-zinc-400" />
                      </button>
                    </div>
                    <form onSubmit={handleEditStaff} className="space-y-6">
                      <div>
                        <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-2">New Basic Salary (AED)</label>
                        <div className="relative">
                          <div className="absolute left-4 top-1/2 -translate-y-1/2 text-xs font-bold text-zinc-400">AED</div>
                          <input 
                            required
                            type="number"
                            step="0.01"
                            value={editSalaryData.newSalary}
                            onChange={(e) => setEditSalaryData({ ...editSalaryData, newSalary: e.target.value })}
                            className="w-full bg-zinc-50 border border-zinc-200 rounded-xl pl-14 pr-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900 transition-all"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-2">New Commission (%)</label>
                        <input 
                          required
                          type="number"
                          step="0.1"
                          value={editSalaryData.newCommission}
                          onChange={(e) => setEditSalaryData({ ...editSalaryData, newCommission: e.target.value })}
                          className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900 transition-all"
                        />
                      </div>
                      <button type="submit" className="w-full py-3 bg-zinc-900 text-white rounded-xl text-sm font-medium hover:bg-zinc-800 transition-colors shadow-lg shadow-zinc-200">
                        Update Profile
                      </button>
                    </form>
                  </>
                ) : (
                  <>
                    <div className="flex justify-between items-start mb-6">
                      <div>
                        <h2 className="text-2xl font-semibold tracking-tight">
                          {formData.type === 'advance' ? 'Record Advance' : 'Log Shop Income'}
                        </h2>
                        <p className="text-sm text-zinc-500 mt-1">
                          {formData.type === 'advance' 
                            ? 'Deduct an amount from future salary.' 
                            : 'Record income to calculate staff commissions.'}
                        </p>
                      </div>
                      <button onClick={() => { setShowAdvanceForm(false); setShowIncomeForm(false); }} className="p-2 hover:bg-zinc-100 rounded-full transition-colors">
                        <X className="w-5 h-5 text-zinc-400" />
                      </button>
                    </div>

                    <form onSubmit={handleAction} className="space-y-6">
                      <div>
                        <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-2">Select Staff Member</label>
                        <select 
                          required
                          value={formData.staffId}
                          onChange={(e) => setFormData({ ...formData, staffId: e.target.value })}
                          className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900 transition-all"
                        >
                          <option value="">Choose a staff...</option>
                          {payroll.map(s => (
                            <option key={s.id} value={s.id}>{s.name}</option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-2">Amount (AED)</label>
                        <div className="relative">
                          <div className="absolute left-4 top-1/2 -translate-y-1/2 text-xs font-bold text-zinc-400">AED</div>
                          <input 
                            required
                            type="number"
                            step="0.01"
                            placeholder="0.00"
                            value={formData.amount}
                            onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                            className="w-full bg-zinc-50 border border-zinc-200 rounded-xl pl-14 pr-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900 transition-all"
                          />
                        </div>
                      </div>

                      {formData.type === 'advance' && (
                        <div>
                          <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-2">Advance Date</label>
                          <input 
                            required
                            type="date"
                            value={formData.date}
                            onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                            className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900 transition-all"
                          />
                        </div>
                      )}

                      <div className="flex gap-3 pt-2">
                        <button 
                          type="button"
                          onClick={() => { setShowAdvanceForm(false); setShowIncomeForm(false); }}
                          className="flex-1 py-3 border border-zinc-200 rounded-xl text-sm font-medium hover:bg-zinc-50 transition-colors"
                        >
                          Cancel
                        </button>
                        <button 
                          type="submit"
                          className="flex-1 py-3 bg-zinc-900 text-white rounded-xl text-sm font-medium hover:bg-zinc-800 transition-colors shadow-lg shadow-zinc-200"
                        >
                          Confirm Entry
                        </button>
                      </div>
                    </form>
                  </>
                )}
              </div>
            </motion.div>
          </div>
        )}

        {selectedStaffProfile && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedStaffProfile(null)}
              className="absolute inset-0 bg-zinc-900/40 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative bg-white w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
            >
              <div className="p-8 border-b border-zinc-100 flex justify-between items-start">
                <div>
                  <h2 className="text-2xl font-semibold tracking-tight">{selectedStaffProfile.name}</h2>
                  <p className="text-sm text-zinc-500 mt-1">Employee History & Performance Profile</p>
                </div>
                <button onClick={() => setSelectedStaffProfile(null)} className="p-2 hover:bg-zinc-100 rounded-full transition-colors">
                  <X className="w-5 h-5 text-zinc-400" />
                </button>
              </div>
              
              <div className="flex-1 overflow-y-auto p-8 space-y-8">
                <div className="grid grid-cols-3 gap-4">
                  <div className="bg-zinc-50 p-4 rounded-2xl">
                    <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-1">Basic Salary</p>
                    <p className="text-lg font-semibold">AED {selectedStaffProfile.basic_salary.toFixed(2)}</p>
                  </div>
                  <div className="bg-zinc-50 p-4 rounded-2xl">
                    <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-1">Commission Rate</p>
                    <p className="text-lg font-semibold">{(selectedStaffProfile.commission_pct * 100).toFixed(0)}%</p>
                  </div>
                  <div className="bg-zinc-50 p-4 rounded-2xl">
                    <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-1">Start Date</p>
                    <p className="text-lg font-semibold">{new Date(selectedStaffProfile.start_date).toLocaleDateString()}</p>
                  </div>
                </div>

                <div className="space-y-4">
                  <h3 className="text-sm font-bold uppercase tracking-widest text-zinc-400">Payment History</h3>
                  <div className="border border-zinc-100 rounded-2xl overflow-hidden">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-zinc-50 text-[10px] font-bold uppercase text-zinc-400">
                        <tr>
                          <th className="px-4 py-3">Date</th>
                          <th className="px-4 py-3">Period</th>
                          <th className="px-4 py-3 text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100">
                        {staffHistory.history.length === 0 ? (
                          <tr><td colSpan={3} className="px-4 py-8 text-center text-zinc-400 italic">No payments yet</td></tr>
                        ) : (
                          staffHistory.history.map(h => (
                            <tr key={h.id}>
                              <td className="px-4 py-3">{new Date(h.date).toLocaleDateString()}</td>
                              <td className="px-4 py-3">{h.month} {h.year}</td>
                              <td className="px-4 py-3 text-right font-medium">AED {h.amount.toFixed(2)}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-8">
                  <div className="space-y-4">
                    <h3 className="text-sm font-bold uppercase tracking-widest text-zinc-400">Recent Advances</h3>
                    <div className="border border-zinc-100 rounded-2xl overflow-hidden">
                      <table className="w-full text-left text-sm">
                        <tbody className="divide-y divide-zinc-100">
                          {staffHistory.advances.length === 0 ? (
                            <tr><td className="px-4 py-4 text-center text-zinc-400 italic">None</td></tr>
                          ) : (
                            staffHistory.advances.map(a => (
                              <tr key={a.id}>
                                <td className="px-4 py-3">{new Date(a.date).toLocaleDateString()}</td>
                                <td className="px-4 py-3 text-right font-medium text-amber-600">-AED {a.amount.toFixed(2)}</td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                  <div className="space-y-4">
                    <h3 className="text-sm font-bold uppercase tracking-widest text-zinc-400">Recent Fines</h3>
                    <div className="border border-zinc-100 rounded-2xl overflow-hidden">
                      <table className="w-full text-left text-sm">
                        <tbody className="divide-y divide-zinc-100">
                          {staffHistory.fines.length === 0 ? (
                            <tr><td className="px-4 py-4 text-center text-zinc-400 italic">None</td></tr>
                          ) : (
                            staffHistory.fines.map(f => (
                              <tr key={f.id}>
                                <td className="px-4 py-3">{new Date(f.date).toLocaleDateString()}</td>
                                <td className="px-4 py-3 text-right font-medium text-rose-600">-AED {f.amount.toFixed(2)}</td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Footer Info */}
      <footer className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 border-t border-zinc-200 mt-12">
        <div className="flex flex-col md:flex-row justify-between items-center gap-4">
          <div className="flex items-center gap-2 text-zinc-400">
            <AlertCircle className="w-4 h-4" />
            <span className="text-xs">Data is stored locally in SQLite. For production, connect to a cloud database.</span>
          </div>
          <div className="text-[10px] font-bold text-zinc-300 uppercase tracking-widest">
            Payroll Pro v1.1 • Typing Center Management
          </div>
        </div>
      </footer>
    </div>
  );
}
