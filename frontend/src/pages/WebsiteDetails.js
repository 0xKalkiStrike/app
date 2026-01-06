import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Globe, Activity, Clock, Search, AlertCircle, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { toast } from 'sonner';
import api from '@/lib/api';

export default function WebsiteDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [website, setWebsite] = useState(null);
  const [checks, setChecks] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedError, setSelectedError] = useState(null);
  const [isErrorDialogOpen, setIsErrorDialogOpen] = useState(false);

  useEffect(() => {
    fetchWebsiteDetails();
    fetchChecks();
  }, [id]);

  const fetchWebsiteDetails = async () => {
    try {
      const response = await api.get(`/websites/${id}`);
      setWebsite(response.data);
    } catch (error) {
      toast.error('Failed to fetch website details');
      navigate('/websites');
    } finally {
      setIsLoading(false);
    }
  };

  const fetchChecks = async () => {
    try {
      const response = await api.get(`/websites/${id}/checks?limit=50`);
      setChecks(response.data);
    } catch (error) {
      console.error('Failed to fetch checks');
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'success': return 'bg-emerald-100 text-emerald-700 border-emerald-200';
      case 'failure': return 'bg-rose-100 text-rose-700 border-rose-200';
      case 'warning': return 'bg-amber-100 text-amber-700 border-amber-200';
      default: return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  const handleErrorClick = (check) => {
    if (check.details?.error) {
      setSelectedError(check);
      setIsErrorDialogOpen(true);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Activity className="w-8 h-8 text-indigo-500 animate-pulse" />
      </div>
    );
  }

  const responseTimeData = checks
    .filter(c => c.response_time && c.check_type === 'load_time')
    .slice(0, 20)
    .reverse()
    .map((check, idx) => ({
      time: new Date(check.timestamp).toLocaleTimeString(),
      ms: check.response_time.toFixed(0)
    }));

  return (
    <div className="p-6 md:p-8 gradient-mesh min-h-full" data-testid="website-details-page">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <Button variant="ghost" onClick={() => navigate('/websites')} className="mb-4" data-testid="back-to-websites-btn">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Websites
          </Button>
          <div className="flex items-start justify-between">
            <div>
              <h1 className="text-4xl font-bold tracking-tight text-slate-900 mb-2" data-testid="website-name">{website?.name}</h1>
              <p className="text-base text-slate-600" data-testid="website-url">{website?.url}</p>
            </div>
            <span className={`px-3 py-1 text-sm font-semibold rounded-full border ${getStatusColor(website?.status)}`} data-testid="website-status">
              {website?.status}
            </span>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <Card className="p-6 bg-white rounded-2xl border border-slate-100 shadow-sm" data-testid="uptime-card">
            <Activity className="w-8 h-8 text-emerald-500 mb-3" strokeWidth={1.5} />
            <p className="text-sm text-slate-600 mb-1">Uptime</p>
            <p className="text-3xl font-bold text-slate-900">{website?.uptime_percentage.toFixed(2)}%</p>
          </Card>

          <Card className="p-6 bg-white rounded-2xl border border-slate-100 shadow-sm" data-testid="response-time-card">
            <Clock className="w-8 h-8 text-indigo-500 mb-3" strokeWidth={1.5} />
            <p className="text-sm text-slate-600 mb-1">Avg Response Time</p>
            <p className="text-3xl font-bold text-slate-900">{website?.avg_response_time.toFixed(0)} <span className="text-lg">ms</span></p>
          </Card>

          <Card className="p-6 bg-white rounded-2xl border border-slate-100 shadow-sm" data-testid="last-check-card">
            <Globe className="w-8 h-8 text-amber-500 mb-3" strokeWidth={1.5} />
            <p className="text-sm text-slate-600 mb-1">Last Check</p>
            <p className="text-lg font-semibold text-slate-900">
              {website?.last_check ? new Date(website.last_check).toLocaleString() : 'Never'}
            </p>
          </Card>
        </div>

        {/* Response Time Chart */}
        {responseTimeData.length > 0 && (
          <Card className="p-6 bg-white rounded-2xl border border-slate-100 shadow-sm mb-8" data-testid="response-time-chart">
            <h3 className="text-2xl font-semibold text-slate-800 mb-6">Load Time History</h3>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={responseTimeData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="time" stroke="#94a3b8" style={{ fontSize: '12px' }} />
                <YAxis stroke="#94a3b8" style={{ fontSize: '12px' }} />
                <Tooltip 
                  contentStyle={{ 
                    backgroundColor: '#fff', 
                    border: '1px solid #e2e8f0',
                    borderRadius: '8px',
                    boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'
                  }}
                />
                <Line type="monotone" dataKey="ms" stroke="#6366f1" strokeWidth={2} dot={{ fill: '#6366f1', r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </Card>
        )}

        {/* Check History */}
        <Card className="p-6 bg-white rounded-2xl border border-slate-100 shadow-sm" data-testid="check-history">
          <h3 className="text-2xl font-semibold text-slate-800 mb-6">Check History</h3>
          <div className="space-y-3">
            {checks.length === 0 ? (
              <p className="text-sm text-slate-500 text-center py-8" data-testid="no-checks-message">No check history available</p>
            ) : (
              checks.map((check, idx) => (
                <div 
                  key={check.check_id} 
                  className={`flex items-center justify-between p-4 rounded-lg border border-slate-200 hover:bg-slate-50 transition-colors ${
                    check.details?.error ? 'cursor-pointer hover:border-rose-300' : ''
                  }`}
                  onClick={() => check.details?.error && handleErrorClick(check)}
                  data-testid={`check-item-${idx}`}
                >
                  <div className="flex items-center gap-4">
                    <span className={`px-2.5 py-1 text-xs font-semibold rounded-full border ${getStatusColor(check.status)}`} data-testid={`check-status-${idx}`}>
                      {check.status}
                    </span>
                    <div>
                      <p className="text-sm font-medium text-slate-900">{check.check_type.toUpperCase().replace('_', ' ')}</p>
                      <p className="text-xs text-slate-500">{new Date(check.timestamp).toLocaleString()}</p>
                    </div>
                  </div>
                  <div className="text-right flex items-center gap-3">
                    {check.response_time && (
                      <p className="text-sm font-semibold text-slate-900">{check.response_time.toFixed(0)} ms</p>
                    )}
                    {check.details?.error && (
                      <div className="flex items-center gap-2">
                        <p className="text-xs text-rose-600 max-w-xs truncate">{check.details.error}</p>
                        <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
                      </div>
                    )}
                    {check.check_type === 'seo' && check.details?.score && (
                      <p className="text-sm font-semibold text-slate-900">Score: {check.details.score}</p>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>

        {/* Error Details Dialog */}
        <Dialog open={isErrorDialogOpen} onOpenChange={setIsErrorDialogOpen}>
          <DialogContent className="max-w-4xl max-h-[80vh] overflow-hidden flex flex-col" data-testid="error-details-dialog">
            <DialogHeader>
              <div className="flex items-center justify-between">
                <DialogTitle className="flex items-center gap-2">
                  <AlertCircle className="w-5 h-5 text-rose-600" />
                  Error Details
                </DialogTitle>
                <Button 
                  variant="ghost" 
                  size="icon" 
                  onClick={() => setIsErrorDialogOpen(false)}
                  data-testid="close-error-dialog-btn"
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            </DialogHeader>
            
            {selectedError && (
              <div className="overflow-y-auto space-y-4 pr-2">
                {/* Check Info */}
                <div className="bg-slate-50 p-4 rounded-lg border border-slate-200">
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <p className="text-slate-500 font-medium">Check Type</p>
                      <p className="text-slate-900 font-semibold">{selectedError.check_type.toUpperCase().replace('_', ' ')}</p>
                    </div>
                    <div>
                      <p className="text-slate-500 font-medium">Status</p>
                      <span className={`inline-flex px-2.5 py-0.5 text-xs font-semibold rounded-full border ${getStatusColor(selectedError.status)}`}>
                        {selectedError.status}
                      </span>
                    </div>
                    <div>
                      <p className="text-slate-500 font-medium">Timestamp</p>
                      <p className="text-slate-900">{new Date(selectedError.timestamp).toLocaleString()}</p>
                    </div>
                    <div>
                      <p className="text-slate-500 font-medium">Check ID</p>
                      <p className="text-slate-900 font-mono text-xs">{selectedError.check_id}</p>
                    </div>
                  </div>
                </div>

                {/* Error Type */}
                {selectedError.details?.error_type && (
                  <div>
                    <h4 className="text-sm font-semibold text-slate-900 mb-2">Error Type</h4>
                    <div className="bg-rose-50 p-3 rounded-lg border border-rose-200">
                      <code className="text-sm text-rose-700 font-mono">{selectedError.details.error_type}</code>
                    </div>
                  </div>
                )}

                {/* Error Message */}
                <div>
                  <h4 className="text-sm font-semibold text-slate-900 mb-2">Error Message</h4>
                  <div className="bg-rose-50 p-4 rounded-lg border border-rose-200">
                    <p className="text-sm text-rose-900 font-mono whitespace-pre-wrap break-words">{selectedError.details?.error}</p>
                  </div>
                </div>

                {/* Stack Trace */}
                {selectedError.details?.error_details && (
                  <div>
                    <h4 className="text-sm font-semibold text-slate-900 mb-2">Stack Trace</h4>
                    <div className="bg-slate-900 p-4 rounded-lg border border-slate-700 overflow-x-auto">
                      <pre className="text-xs text-slate-200 font-mono whitespace-pre-wrap break-words">{selectedError.details.error_details}</pre>
                    </div>
                  </div>
                )}

                {/* Additional Details */}
                {selectedError.details && Object.keys(selectedError.details).filter(k => !['error', 'error_type', 'error_details'].includes(k)).length > 0 && (
                  <div>
                    <h4 className="text-sm font-semibold text-slate-900 mb-2">Additional Information</h4>
                    <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
                      <pre className="text-xs text-blue-900 font-mono whitespace-pre-wrap break-words">
                        {JSON.stringify(
                          Object.fromEntries(
                            Object.entries(selectedError.details).filter(([k]) => !['error', 'error_type', 'error_details'].includes(k))
                          ),
                          null,
                          2
                        )}
                      </pre>
                    </div>
                  </div>
                )}

                {/* Troubleshooting Tips */}
                <div>
                  <h4 className="text-sm font-semibold text-slate-900 mb-2">Troubleshooting Tips</h4>
                  <div className="bg-amber-50 p-4 rounded-lg border border-amber-200 space-y-2">
                    <p className="text-xs text-amber-900">
                      <strong>Common Solutions:</strong>
                    </p>
                    <ul className="text-xs text-amber-900 list-disc list-inside space-y-1">
                      {selectedError.details?.error_type === 'TimeoutError' && (
                        <>
                          <li>The website took too long to respond (timeout exceeded)</li>
                          <li>Check if the server is experiencing high load</li>
                          <li>Verify the website URL is correct</li>
                        </>
                      )}
                      {selectedError.details?.error_type === 'ConnectTimeout' && (
                        <>
                          <li>Unable to establish connection to the server</li>
                          <li>Check if the website is down or unreachable</li>
                          <li>Verify firewall or network settings</li>
                        </>
                      )}
                      {selectedError.details?.error_type === 'SSLError' && (
                        <>
                          <li>SSL/TLS certificate issue detected</li>
                          <li>Check if the SSL certificate is valid and not expired</li>
                          <li>Verify the certificate chain is properly configured</li>
                        </>
                      )}
                      {selectedError.details?.error_type === 'HTTPError' && (
                        <>
                          <li>HTTP error response received from server</li>
                          <li>Check server logs for detailed error information</li>
                          <li>Verify the endpoint exists and is accessible</li>
                        </>
                      )}
                      <li>Review the stack trace above for specific code locations</li>
                      <li>Contact your system administrator if the issue persists</li>
                    </ul>
                  </div>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
