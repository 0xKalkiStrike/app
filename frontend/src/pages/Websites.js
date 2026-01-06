import React, { useState, useEffect } from 'react';
import { Plus, Globe, Trash2, Search, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { Link } from 'react-router-dom';
import api from '@/lib/api';

export default function Websites() {
  const [websites, setWebsites] = useState([]);
  const [groups, setGroups] = useState([]);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [formData, setFormData] = useState({ name: '', url: '', group_id: 'none' });
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    fetchWebsites();
    fetchGroups();
  }, []);

  const fetchWebsites = async () => {
    try {
      const response = await api.get('/websites');
      setWebsites(response.data);
    } catch (error) {
      toast.error('Failed to fetch websites');
    }
  };

  const fetchGroups = async () => {
    try {
      const response = await api.get('/groups');
      setGroups(response.data);
    } catch (error) {
      console.error('Failed to fetch groups');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const payload = {
        name: formData.name,
        url: formData.url,
        group_id: formData.group_id || null
      };
      await api.post('/websites', payload);
      toast.success('Website added successfully!');
      setIsDialogOpen(false);
      setFormData({ name: '', url: '', group_id: '' });
      fetchWebsites();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to add website');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async (websiteId, websiteName) => {
    if (window.confirm(`Are you sure you want to delete ${websiteName}?`)) {
      try {
        await api.delete(`/websites/${websiteId}`);
        toast.success('Website deleted successfully!');
        fetchWebsites();
      } catch (error) {
        toast.error('Failed to delete website');
      }
    }
  };

  const handleManualCheck = async (websiteId) => {
    try {
      await api.post(`/websites/${websiteId}/check`);
      toast.success('Check initiated! Results will appear shortly.');
      setTimeout(fetchWebsites, 3000);
    } catch (error) {
      toast.error('Failed to initiate check');
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'online': return 'bg-emerald-100 text-emerald-700 border-emerald-200';
      case 'offline': return 'bg-rose-100 text-rose-700 border-rose-200';
      case 'warning': return 'bg-amber-100 text-amber-700 border-amber-200';
      default: return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  const filteredWebsites = websites.filter(website =>
    website.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    website.url.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="p-6 md:p-8 gradient-mesh min-h-full" data-testid="websites-page">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-4xl font-bold tracking-tight text-slate-900 mb-2" data-testid="websites-title">Websites</h1>
            <p className="text-base text-slate-600">Manage and monitor your websites</p>
          </div>
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button className="bg-indigo-500 hover:bg-indigo-600 text-white shadow-md shadow-indigo-500/20 rounded-xl px-6 py-2.5 font-medium transition-all active:scale-95" data-testid="add-website-btn">
                <Plus className="w-4 h-4 mr-2" />
                Add Website
              </Button>
            </DialogTrigger>
            <DialogContent data-testid="add-website-dialog">
              <DialogHeader>
                <DialogTitle>Add New Website</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4" data-testid="add-website-form">
                <div>
                  <Label htmlFor="name">Website Name</Label>
                  <Input
                    id="name"
                    placeholder="My Website"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    required
                    data-testid="website-name-input"
                  />
                </div>
                <div>
                  <Label htmlFor="url">URL</Label>
                  <Input
                    id="url"
                    type="url"
                    placeholder="https://example.com"
                    value={formData.url}
                    onChange={(e) => setFormData({ ...formData, url: e.target.value })}
                    required
                    data-testid="website-url-input"
                  />
                </div>
                <div>
                  <Label htmlFor="group">Group (Optional)</Label>
                  <Select value={formData.group_id} onValueChange={(value) => setFormData({ ...formData, group_id: value })}>
                    <SelectTrigger data-testid="website-group-select">
                      <SelectValue placeholder="Select a group" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none" data-testid="group-none">No Group</SelectItem>
                      {groups.map((group) => (
                        <SelectItem key={group.group_id} value={group.group_id} data-testid={`group-option-${group.group_id}`}>
                          {group.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Button type="submit" className="w-full" disabled={isLoading} data-testid="submit-website-btn">
                  {isLoading ? 'Adding...' : 'Add Website'}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {/* Search */}
        <div className="mb-6">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-slate-400" />
            <Input
              placeholder="Search websites..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
              data-testid="search-websites-input"
            />
          </div>
        </div>

        {/* Websites Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredWebsites.map((website, idx) => (
            <Card key={website.website_id} className="p-6 bg-white rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow" data-testid={`website-card-${idx}`}>
              <div className="flex items-start justify-between mb-4">
                <Globe className="w-8 h-8 text-indigo-500" strokeWidth={1.5} />
                <span className={`px-2.5 py-0.5 text-xs font-semibold rounded-full border ${getStatusColor(website.status)}`} data-testid={`website-status-${idx}`}>
                  {website.status}
                </span>
              </div>
              
              <h3 className="text-lg font-semibold text-slate-900 mb-2">{website.name}</h3>
              <p className="text-sm text-slate-600 truncate mb-4">{website.url}</p>
              
              <div className="grid grid-cols-2 gap-2 mb-4 text-sm">
                <div>
                  <p className="text-slate-500 text-xs">Uptime</p>
                  <p className="font-semibold text-slate-900">{website.uptime_percentage.toFixed(1)}%</p>
                </div>
                <div>
                  <p className="text-slate-500 text-xs">Avg Response</p>
                  <p className="font-semibold text-slate-900">{website.avg_response_time.toFixed(0)}ms</p>
                </div>
              </div>
              
              <div className="flex gap-2">
                <Link to={`/websites/${website.website_id}`} className="flex-1">
                  <Button variant="outline" className="w-full" size="sm" data-testid={`view-details-btn-${idx}`}>
                    View Details
                  </Button>
                </Link>
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => handleManualCheck(website.website_id)}
                  data-testid={`check-now-btn-${idx}`}
                >
                  <RefreshCw className="w-4 h-4" />
                </Button>
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => handleDelete(website.website_id, website.name)}
                  className="text-rose-600 hover:text-rose-700 hover:bg-rose-50"
                  data-testid={`delete-website-btn-${idx}`}
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            </Card>
          ))}
        </div>

        {filteredWebsites.length === 0 && (
          <Card className="p-12 bg-white rounded-2xl border border-slate-100 shadow-sm text-center" data-testid="no-websites-found">
            <Globe className="w-12 h-12 text-slate-400 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-slate-900 mb-2">No websites found</h3>
            <p className="text-sm text-slate-600">Start by adding your first website to monitor</p>
          </Card>
        )}
      </div>
    </div>
  );
}
