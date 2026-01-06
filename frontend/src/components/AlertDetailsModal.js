import React from 'react';
import { 
  AlertCircle, AlertTriangle, CheckCircle, X, ExternalLink, Clock, 
  Zap, Shield, Activity, TrendingDown, FileText, Lightbulb
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useNavigate } from 'react-router-dom';

export const AlertDetailsModal = ({ alert, isOpen, onClose, onResolve }) => {
  const navigate = useNavigate();

  if (!alert) return null;

  const getSeverityColor = (severity) => {
    switch (severity) {
      case 'critical': return 'bg-red-100 text-red-700 border-red-300';
      case 'high': return 'bg-orange-100 text-orange-700 border-orange-300';
      case 'medium': return 'bg-amber-100 text-amber-700 border-amber-300';
      case 'low': return 'bg-yellow-100 text-yellow-700 border-yellow-300';
      default: return 'bg-slate-100 text-slate-700 border-slate-300';
    }
  };

  const getSeverityIcon = (severity) => {
    switch (severity) {
      case 'critical': return <Zap className="w-5 h-5 text-red-600" />;
      case 'high': return <AlertCircle className="w-5 h-5 text-orange-600" />;
      case 'medium': return <AlertTriangle className="w-5 h-5 text-amber-600" />;
      default: return <Activity className="w-5 h-5 text-yellow-600" />;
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

  const getPriorityColor = (priority) => {
    switch (priority) {
      case 'critical': return 'text-red-600 bg-red-50 border-red-200';
      case 'high': return 'text-orange-600 bg-orange-50 border-orange-200';
      case 'medium': return 'text-amber-600 bg-amber-50 border-amber-200';
      case 'low': return 'text-blue-600 bg-blue-50 border-blue-200';
      default: return 'text-slate-600 bg-slate-50 border-slate-200';
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-6xl max-h-[90vh] overflow-hidden flex flex-col" data-testid="advanced-alert-details-dialog">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <DialogTitle className="flex items-center gap-3">
              {getSeverityIcon(alert.severity)}
              <span className="text-2xl">Alert Analysis</span>
              <span className={`px-3 py-1 text-xs font-bold rounded-full border ${getSeverityColor(alert.severity)}`}>
                {alert.severity?.toUpperCase() || 'MEDIUM'}
              </span>
            </DialogTitle>
            <Button 
              variant="ghost" 
              size="icon" 
              onClick={onClose}
              data-testid="close-advanced-alert-dialog"
            >
              <X className="w-5 h-5" />
            </Button>
          </div>
        </DialogHeader>
        
        <div className="overflow-y-auto space-y-6 pr-2">
          {/* Website Info Card */}
          <div className="bg-gradient-to-r from-indigo-50 to-purple-50 p-5 rounded-xl border border-indigo-200">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div>
                <p className="text-xs text-indigo-600 font-semibold mb-1">Website</p>
                <div className="flex items-center gap-2">
                  <p className="text-lg font-bold text-slate-900">{alert.website_name}</p>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 w-6 p-0"
                    onClick={() => {
                      navigate(`/websites/${alert.website_id}`);
                      onClose();
                    }}
                    data-testid="navigate-to-website"
                  >
                    <ExternalLink className="w-4 h-4 text-indigo-600" />
                  </Button>
                </div>
                <p className="text-xs text-slate-600 mt-1 truncate">{alert.website_url}</p>
              </div>
              <div>
                <p className="text-xs text-indigo-600 font-semibold mb-1">Alert Time</p>
                <p className="text-sm font-semibold text-slate-900">{new Date(alert.timestamp).toLocaleString()}</p>
              </div>
              <div>
                <p className="text-xs text-indigo-600 font-semibold mb-1">Status</p>
                <span className={`inline-flex px-2.5 py-1 text-xs font-bold rounded-full ${
                  alert.resolved ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                }`}>
                  {alert.resolved ? '✓ Resolved' : '⚠ Active'}
                </span>
              </div>
              {alert.resolution_time_seconds && (
                <div>
                  <p className="text-xs text-indigo-600 font-semibold mb-1">Resolution Time</p>
                  <p className="text-sm font-semibold text-slate-900 flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {Math.floor(alert.resolution_time_seconds / 60)}m {Math.floor(alert.resolution_time_seconds % 60)}s
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Impact Analysis */}
          {alert.impact_analysis && (
            <div className="bg-white border-2 border-rose-200 rounded-xl p-5">
              <h3 className="text-lg font-bold text-slate-900 mb-4 flex items-center gap-2">
                <TrendingDown className="w-5 h-5 text-rose-600" />
                Impact Analysis
              </h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className={`p-3 rounded-lg border-2 ${alert.impact_analysis.user_facing ? 'bg-rose-50 border-rose-200' : 'bg-emerald-50 border-emerald-200'}`}>
                  <p className="text-xs font-semibold text-slate-600 mb-1">User Facing</p>
                  <p className={`text-lg font-bold ${alert.impact_analysis.user_facing ? 'text-rose-700' : 'text-emerald-700'}`}>
                    {alert.impact_analysis.user_facing ? 'Yes' : 'No'}
                  </p>
                </div>
                <div className={`p-3 rounded-lg border-2 ${alert.impact_analysis.availability_impact ? 'bg-rose-50 border-rose-200' : 'bg-emerald-50 border-emerald-200'}`}>
                  <p className="text-xs font-semibold text-slate-600 mb-1">Availability</p>
                  <p className={`text-lg font-bold ${alert.impact_analysis.availability_impact ? 'text-rose-700' : 'text-emerald-700'}`}>
                    {alert.impact_analysis.availability_impact ? 'Affected' : 'Normal'}
                  </p>
                </div>
                <div className={`p-3 rounded-lg border-2 ${alert.impact_analysis.performance_impact ? 'bg-amber-50 border-amber-200' : 'bg-emerald-50 border-emerald-200'}`}>
                  <p className="text-xs font-semibold text-slate-600 mb-1">Performance</p>
                  <p className={`text-lg font-bold ${alert.impact_analysis.performance_impact ? 'text-amber-700' : 'text-emerald-700'}`}>
                    {alert.impact_analysis.performance_impact ? 'Degraded' : 'Normal'}
                  </p>
                </div>
                <div className={`p-3 rounded-lg border-2 ${alert.impact_analysis.seo_impact ? 'bg-amber-50 border-amber-200' : 'bg-emerald-50 border-emerald-200'}`}>
                  <p className="text-xs font-semibold text-slate-600 mb-1">SEO</p>
                  <p className={`text-lg font-bold ${alert.impact_analysis.seo_impact ? 'text-amber-700' : 'text-emerald-700'}`}>
                    {alert.impact_analysis.seo_impact ? 'Issues' : 'Normal'}
                  </p>
                </div>
              </div>
              {alert.impact_analysis.estimated_downtime && (
                <div className="mt-4 p-3 bg-slate-50 rounded-lg border border-slate-200">
                  <p className="text-sm">
                    <span className="font-semibold">Estimated Impact:</span>{' '}
                    <span className="text-slate-700">{alert.impact_analysis.estimated_downtime}</span>
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Root Cause Analysis */}
          {alert.root_cause_analysis && alert.root_cause_analysis.root_causes && alert.root_cause_analysis.root_causes.length > 0 && (
            <div className="bg-white border-2 border-purple-200 rounded-xl p-5">
              <h3 className="text-lg font-bold text-slate-900 mb-4 flex items-center gap-2">
                <FileText className="w-5 h-5 text-purple-600" />
                Root Cause Analysis
              </h3>
              <div className="space-y-4">
                {alert.root_cause_analysis.root_causes.map((cause, idx) => (
                  <div key={idx} className="bg-purple-50 border-l-4 border-purple-500 p-4 rounded-r-lg">
                    <div className="flex items-start justify-between mb-2">
                      <h4 className="text-base font-bold text-purple-900">{cause.category}</h4>
                      <span className="px-2 py-1 text-xs font-bold rounded-full bg-purple-100 text-purple-700">
                        {cause.confidence}% confidence
                      </span>
                    </div>
                    <p className="text-sm text-purple-800 mb-3">{cause.description}</p>
                    <div className="bg-white p-3 rounded border border-purple-200">
                      <p className="text-xs font-semibold text-purple-900 mb-2">Likely Causes:</p>
                      <ul className="text-sm text-purple-800 space-y-1">
                        {cause.likely_causes.map((c, i) => (
                          <li key={i} className="flex items-start gap-2">
                            <span className="text-purple-500 mt-0.5">•</span>
                            <span>{c}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Remediation Suggestions */}
          {alert.remediation_suggestions && alert.remediation_suggestions.length > 0 && (
            <div className="bg-white border-2 border-emerald-200 rounded-xl p-5">
              <h3 className="text-lg font-bold text-slate-900 mb-4 flex items-center gap-2">
                <Lightbulb className="w-5 h-5 text-emerald-600" />
                Remediation Suggestions
              </h3>
              <div className="space-y-4">
                {alert.remediation_suggestions.map((suggestion, idx) => (
                  <div key={idx} className={`border-2 rounded-xl p-4 ${getPriorityColor(suggestion.priority)}`}>
                    <div className="flex items-start justify-between mb-3">
                      <h4 className="text-base font-bold">{suggestion.title}</h4>
                      <div className="flex items-center gap-2">
                        <span className={`px-2.5 py-1 text-xs font-bold rounded-full border-2 ${getPriorityColor(suggestion.priority)}`}>
                          {suggestion.priority.toUpperCase()}
                        </span>
                        {suggestion.estimated_time && (
                          <span className="px-2 py-1 text-xs font-semibold bg-white rounded-full border flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {suggestion.estimated_time}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="bg-white p-3 rounded-lg border">
                      <p className="text-xs font-semibold text-slate-700 mb-2">Action Steps:</p>
                      <ol className="text-sm space-y-2">
                        {suggestion.steps.map((step, i) => (
                          <li key={i} className="flex items-start gap-2">
                            <span className="flex-shrink-0 w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-xs font-bold">
                              {i + 1}
                            </span>
                            <span className="text-slate-700">{step}</span>
                          </li>
                        ))}
                      </ol>
                    </div>
                    {suggestion.documentation && (
                      <a 
                        href={suggestion.documentation}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                      >
                        <ExternalLink className="w-3 h-3" />
                        View Documentation
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Failed Checks Details */}
          {alert.failed_checks && alert.failed_checks.length > 0 && (
            <div className="bg-white border-2 border-slate-200 rounded-xl p-5">
              <h3 className="text-lg font-bold text-slate-900 mb-4 flex items-center gap-2">
                <Shield className="w-5 h-5 text-slate-600" />
                Failed Checks ({alert.failed_checks.length})
              </h3>
              <div className="space-y-3">
                {alert.failed_checks.map((check, checkIdx) => (
                  <details key={checkIdx} className="bg-slate-50 border border-slate-200 rounded-lg">
                    <summary className="p-4 cursor-pointer hover:bg-slate-100 rounded-lg transition-colors">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <span className={`px-3 py-1 text-xs font-bold rounded-full border ${getStatusColor(check.status)}`}>
                            {check.status}
                          </span>
                          <span className="text-sm font-bold text-slate-900">
                            {check.check_type.toUpperCase().replace('_', ' ')}
                          </span>
                        </div>
                        {check.response_time && (
                          <span className="text-sm font-semibold text-slate-700">{check.response_time.toFixed(0)} ms</span>
                        )}
                      </div>
                    </summary>
                    <div className="p-4 pt-0 space-y-3">
                      {check.details?.error && (
                        <>
                          {check.details.error_type && (
                            <div>
                              <p className="text-xs font-bold text-slate-700 mb-1">Error Type</p>
                              <code className="block text-xs bg-rose-50 text-rose-700 p-2 rounded border border-rose-200 font-mono">
                                {check.details.error_type}
                              </code>
                            </div>
                          )}
                          <div>
                            <p className="text-xs font-bold text-slate-700 mb-1">Error Message</p>
                            <div className="bg-rose-50 p-3 rounded border border-rose-200">
                              <p className="text-xs text-rose-900 font-mono whitespace-pre-wrap break-words">
                                {check.details.error}
                              </p>
                            </div>
                          </div>
                          {check.details.error_details && (
                            <div>
                              <p className="text-xs font-bold text-slate-700 mb-1">Stack Trace</p>
                              <div className="bg-slate-900 p-3 rounded border border-slate-700 max-h-40 overflow-y-auto">
                                <pre className="text-xs text-slate-200 font-mono whitespace-pre-wrap break-words">
                                  {check.details.error_details}
                                </pre>
                              </div>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </details>
                ))}
              </div>
            </div>
          )}

          {/* Resolution Action */}
          {!alert.resolved && (
            <div className="pt-4 border-t-2 border-slate-200">
              <Button
                onClick={() => {
                  onResolve(alert.alert_id);
                  onClose();
                }}
                className="w-full bg-emerald-500 hover:bg-emerald-600 text-white font-bold py-6 text-base rounded-xl shadow-lg shadow-emerald-500/30 transition-all active:scale-95"
                data-testid="resolve-alert-action-btn"
              >
                <CheckCircle className="w-5 h-5 mr-2" />
                Mark as Resolved
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
