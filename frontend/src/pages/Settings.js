import React, { useState, useEffect } from 'react';
import { User, Mail, Shield, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card } from '@/components/ui/card';
import { toast } from 'sonner';
import api from '@/lib/api';

export default function Settings() {
  const [user, setUser] = useState(null);
  const [resendApiKey, setResendApiKey] = useState('');
  const [senderEmail, setSenderEmail] = useState('');
  const [testEmail, setTestEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isTestingEmail, setIsTestingEmail] = useState(false);
  const [emailConfigured, setEmailConfigured] = useState(false);

  useEffect(() => {
    fetchUserData();
    fetchEmailSettings();
  }, []);

  const fetchUserData = async () => {
    try {
      const response = await api.get('/auth/me');
      setUser(response.data);
      setTestEmail(response.data.email);
    } catch (error) {
      toast.error('Failed to fetch user data');
    }
  };

  const fetchEmailSettings = async () => {
    try {
      const response = await api.get('/settings/email');
      setEmailConfigured(response.data.resend_api_key_configured);
      setSenderEmail(response.data.sender_email);
    } catch (error) {
      console.error('Failed to fetch email settings');
    }
  };

  const handleSaveEmailSettings = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    
    try {
      await api.post('/settings/email', null, {
        params: {
          resend_api_key: resendApiKey || undefined,
          sender_email: senderEmail || undefined
        }
      });
      toast.success('Email settings saved successfully!');
      setResendApiKey('');
      fetchEmailSettings();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to save email settings');
    } finally {
      setIsLoading(false);
    }
  };

  const handleTestEmail = async () => {
    if (!testEmail) {
      toast.error('Please enter a test email address');
      return;
    }
    
    setIsTestingEmail(true);
    try {
      await api.post('/settings/email/test', null, {
        params: { test_email: testEmail }
      });
      toast.success(`Test email sent to ${testEmail}! Check your inbox.`);
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to send test email');
    } finally {
      setIsTestingEmail(false);
    }
  };

  if (!user) {
    return (
      <div className="flex items-center justify-center h-full">
        <User className="w-8 h-8 text-indigo-500 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="p-6 md:p-8 gradient-mesh min-h-full" data-testid="settings-page">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold tracking-tight text-slate-900 mb-2" data-testid="settings-title">Settings</h1>
          <p className="text-base text-slate-600">Manage your account and notification preferences</p>
        </div>

        {/* User Profile */}
        <Card className="p-6 bg-white rounded-2xl border border-slate-100 shadow-sm mb-6" data-testid="profile-card">
          <h2 className="text-2xl font-semibold text-slate-800 mb-6 flex items-center">
            <User className="w-6 h-6 mr-2 text-indigo-500" />
            Profile Information
          </h2>
          <div className="space-y-4">
            <div>
              <Label>Full Name</Label>
              <Input value={user.name} readOnly data-testid="user-name-display" />
            </div>
            <div>
              <Label>Email</Label>
              <Input value={user.email} readOnly data-testid="user-email-display" />
            </div>
            <div>
              <Label>Role</Label>
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-indigo-500" />
                <span className="text-sm font-medium text-slate-700 capitalize" data-testid="user-role-display">{user.role}</span>
              </div>
            </div>
          </div>
        </Card>

        {/* Email Notification Settings */}
        <Card className="p-6 bg-white rounded-2xl border border-slate-100 shadow-sm mb-6" data-testid="email-settings-card">
          <h2 className="text-2xl font-semibold text-slate-800 mb-6 flex items-center">
            <Mail className="w-6 h-6 mr-2 text-indigo-500" />
            Email Notification Settings
          </h2>
          
          {/* Status Badge */}
          <div className="mb-4">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-slate-700">Status:</span>
              <span className={`px-3 py-1 text-xs font-bold rounded-full ${
                emailConfigured 
                  ? 'bg-emerald-100 text-emerald-700 border border-emerald-200' 
                  : 'bg-amber-100 text-amber-700 border border-amber-200'
              }`}>
                {emailConfigured ? '✓ Configured' : '⚠ Not Configured'}
              </span>
            </div>
          </div>

          <form onSubmit={handleSaveEmailSettings} className="space-y-4" data-testid="email-settings-form">
            <div>
              <Label htmlFor="resend-key">Resend API Key</Label>
              <Input
                id="resend-key"
                type="password"
                placeholder={emailConfigured ? "••••••••••••••••••••" : "re_xxxxxxxxxxxxx"}
                value={resendApiKey}
                onChange={(e) => setResendApiKey(e.target.value)}
                data-testid="resend-api-key-input"
              />
              <p className="text-xs text-slate-500 mt-1">
                Get your API key from <a href="https://resend.com/api-keys" target="_blank" rel="noopener noreferrer" className="text-indigo-600 hover:underline">resend.com/api-keys</a> (Free: 100 emails/day)
              </p>
            </div>
            <div>
              <Label htmlFor="sender-email">Sender Email</Label>
              <Input
                id="sender-email"
                type="email"
                placeholder="alerts@yourdomain.com"
                value={senderEmail}
                onChange={(e) => setSenderEmail(e.target.value)}
                data-testid="sender-email-input"
              />
              <p className="text-xs text-slate-500 mt-1">Use onboarding@resend.dev for testing or your verified domain</p>
            </div>
            <Button type="submit" disabled={isLoading} className="bg-indigo-500 hover:bg-indigo-600" data-testid="save-email-settings-btn">
              <Save className="w-4 h-4 mr-2" />
              {isLoading ? 'Saving...' : 'Save Settings'}
            </Button>
          </form>

          {/* Test Email Section */}
          {emailConfigured && (
            <div className="mt-6 pt-6 border-t border-slate-200">
              <h3 className="text-lg font-semibold text-slate-800 mb-4">Test Email Notifications</h3>
              <div className="flex gap-2">
                <Input
                  type="email"
                  placeholder="test@example.com"
                  value={testEmail}
                  onChange={(e) => setTestEmail(e.target.value)}
                  className="flex-1"
                  data-testid="test-email-input"
                />
                <Button 
                  onClick={handleTestEmail} 
                  disabled={isTestingEmail}
                  variant="outline"
                  className="border-indigo-200 text-indigo-600 hover:bg-indigo-50"
                  data-testid="send-test-email-btn"
                >
                  {isTestingEmail ? 'Sending...' : 'Send Test Email'}
                </Button>
              </div>
              <p className="text-xs text-slate-500 mt-2">Send a test email to verify your configuration</p>
            </div>
          )}
        </Card>

        {/* Browser Notifications */}
        <Card className="p-6 bg-white rounded-2xl border border-slate-100 shadow-sm" data-testid="browser-notifications-card">
          <h2 className="text-2xl font-semibold text-slate-800 mb-4 flex items-center">
            <Bell className="w-6 h-6 mr-2 text-indigo-500" />
            Browser Notifications
          </h2>
          <p className="text-sm text-slate-600 mb-4">
            Receive real-time alerts in your browser when issues are detected.
          </p>
          <div className="flex items-center justify-between p-4 bg-slate-50 rounded-lg">
            <div>
              <p className="text-sm font-medium text-slate-900">Notification Status</p>
              <p className="text-xs text-slate-500 mt-1">
                {Notification.permission === 'granted' ? 'Enabled' : Notification.permission === 'denied' ? 'Blocked' : 'Not enabled'}
              </p>
            </div>
            {Notification.permission !== 'granted' && (
              <Button
                onClick={() => Notification.requestPermission()}
                variant="outline"
                data-testid="enable-notifications-btn"
              >
                Enable
              </Button>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}

const Bell = ({ className }) => (
  <svg className={className} xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path>
    <path d="M13.73 21a2 2 0 0 1-3.46 0"></path>
  </svg>
);
