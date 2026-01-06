import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Activity } from 'lucide-react';
import { toast } from 'sonner';
import api from '@/lib/api';

export default function Register({ setAuth }) {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({ email: '', password: '', name: '', role: 'member' });
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const response = await api.post('/auth/register', formData);
      localStorage.setItem('token', response.data.access_token);
      localStorage.setItem('user', JSON.stringify(response.data.user));
      setAuth(true);
      toast.success('Registration successful!');
      navigate('/dashboard');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Registration failed');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen gradient-mesh flex items-center justify-center p-4">
      <Card className="w-full max-w-md p-8 bg-white rounded-2xl border border-slate-100 shadow-lg" data-testid="register-card">
        <div className="flex items-center justify-center mb-6">
          <div className="flex items-center gap-2">
            <Activity className="w-8 h-8 text-indigo-600" strokeWidth={2} />
            <h1 className="text-2xl font-bold text-slate-900">Web Watchdog</h1>
          </div>
        </div>
        
        <h2 className="text-xl font-semibold text-center text-slate-900 mb-6">Create Account</h2>
        
        <form onSubmit={handleSubmit} className="space-y-4" data-testid="register-form">
          <div>
            <Label htmlFor="name">Full Name</Label>
            <Input
              id="name"
              type="text"
              placeholder="John Doe"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              required
              data-testid="register-name-input"
            />
          </div>
          
          <div>
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              placeholder="you@example.com"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              required
              data-testid="register-email-input"
            />
          </div>
          
          <div>
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              placeholder="••••••••"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              required
              data-testid="register-password-input"
            />
          </div>
          
          <div>
            <Label htmlFor="role">Role</Label>
            <Select value={formData.role} onValueChange={(value) => setFormData({ ...formData, role: value })}>
              <SelectTrigger data-testid="register-role-select">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="member" data-testid="role-member">Team Member</SelectItem>
                <SelectItem value="admin" data-testid="role-admin">Admin</SelectItem>
              </SelectContent>
            </Select>
          </div>
          
          <Button 
            type="submit" 
            className="w-full bg-indigo-500 hover:bg-indigo-600 text-white shadow-md shadow-indigo-500/20 rounded-xl py-5 font-medium transition-all active:scale-95"
            disabled={isLoading}
            data-testid="register-submit-btn"
          >
            {isLoading ? 'Creating account...' : 'Create Account'}
          </Button>
        </form>
        
        <p className="mt-6 text-center text-sm text-slate-600">
          Already have an account?{' '}
          <Link to="/login" className="text-indigo-600 font-medium hover:text-indigo-700" data-testid="login-link">
            Sign in here
          </Link>
        </p>
      </Card>
    </div>
  );
}
