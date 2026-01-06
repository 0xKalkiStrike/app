import React, { useState, useEffect } from 'react';
import { Plus, Users, Trash2, Edit } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import api from '@/lib/api';

export default function Groups() {
  const [groups, setGroups] = useState([]);
  const [websites, setWebsites] = useState([]);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState(null);
  const [formData, setFormData] = useState({ 
    name: '', 
    website_ids: [], 
    member_emails: [''] 
  });
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    fetchGroups();
    fetchWebsites();
  }, []);

  const fetchGroups = async () => {
    try {
      const response = await api.get('/groups');
      setGroups(response.data);
    } catch (error) {
      toast.error('Failed to fetch groups');
    }
  };

  const fetchWebsites = async () => {
    try {
      const response = await api.get('/websites');
      setWebsites(response.data);
    } catch (error) {
      console.error('Failed to fetch websites');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const payload = {
        name: formData.name,
        website_ids: formData.website_ids,
        member_emails: formData.member_emails.filter(email => email.trim() !== '')
      };

      if (editingGroup) {
        await api.put(`/groups/${editingGroup.group_id}`, payload);
        toast.success('Group updated successfully!');
      } else {
        await api.post('/groups', payload);
        toast.success('Group created successfully!');
      }
      
      setIsDialogOpen(false);
      setEditingGroup(null);
      setFormData({ name: '', website_ids: [], member_emails: [''] });
      fetchGroups();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to save group');
    } finally {
      setIsLoading(false);
    }
  };

  const handleEdit = (group) => {
    setEditingGroup(group);
    setFormData({
      name: group.name,
      website_ids: group.website_ids,
      member_emails: group.member_emails.length > 0 ? group.member_emails : ['']
    });
    setIsDialogOpen(true);
  };

  const handleDelete = async (groupId, groupName) => {
    if (window.confirm(`Are you sure you want to delete ${groupName}?`)) {
      try {
        await api.delete(`/groups/${groupId}`);
        toast.success('Group deleted successfully!');
        fetchGroups();
      } catch (error) {
        toast.error('Failed to delete group');
      }
    }
  };

  const toggleWebsite = (websiteId) => {
    setFormData(prev => ({
      ...prev,
      website_ids: prev.website_ids.includes(websiteId)
        ? prev.website_ids.filter(id => id !== websiteId)
        : [...prev.website_ids, websiteId]
    }));
  };

  const addEmailField = () => {
    setFormData(prev => ({ ...prev, member_emails: [...prev.member_emails, ''] }));
  };

  const updateEmail = (index, value) => {
    setFormData(prev => {
      const newEmails = [...prev.member_emails];
      newEmails[index] = value;
      return { ...prev, member_emails: newEmails };
    });
  };

  const removeEmail = (index) => {
    setFormData(prev => ({
      ...prev,
      member_emails: prev.member_emails.filter((_, i) => i !== index)
    }));
  };

  const getWebsiteName = (websiteId) => {
    const website = websites.find(w => w.website_id === websiteId);
    return website ? website.name : 'Unknown';
  };

  return (
    <div className="p-6 md:p-8 gradient-mesh min-h-full" data-testid="groups-page">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-4xl font-bold tracking-tight text-slate-900 mb-2" data-testid="groups-title">Groups</h1>
            <p className="text-base text-slate-600">Organize websites and manage team notifications</p>
          </div>
          <Dialog open={isDialogOpen} onOpenChange={(open) => {
            setIsDialogOpen(open);
            if (!open) {
              setEditingGroup(null);
              setFormData({ name: '', website_ids: [], member_emails: [''] });
            }
          }}>
            <DialogTrigger asChild>
              <Button className="bg-indigo-500 hover:bg-indigo-600 text-white shadow-md shadow-indigo-500/20 rounded-xl px-6 py-2.5 font-medium transition-all active:scale-95" data-testid="create-group-btn">
                <Plus className="w-4 h-4 mr-2" />
                Create Group
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto" data-testid="create-group-dialog">
              <DialogHeader>
                <DialogTitle>{editingGroup ? 'Edit Group' : 'Create New Group'}</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4" data-testid="group-form">
                <div>
                  <Label htmlFor="group-name">Group Name</Label>
                  <Input
                    id="group-name"
                    placeholder="Production Servers"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    required
                    data-testid="group-name-input"
                  />
                </div>

                <div>
                  <Label>Websites</Label>
                  <div className="border border-slate-200 rounded-lg p-4 space-y-2 max-h-48 overflow-y-auto" data-testid="websites-selection">
                    {websites.length === 0 ? (
                      <p className="text-sm text-slate-500">No websites available. Add websites first.</p>
                    ) : (
                      websites.map((website) => (
                        <label key={website.website_id} className="flex items-center gap-2 cursor-pointer hover:bg-slate-50 p-2 rounded" data-testid={`website-checkbox-${website.website_id}`}>
                          <input
                            type="checkbox"
                            checked={formData.website_ids.includes(website.website_id)}
                            onChange={() => toggleWebsite(website.website_id)}
                            className="w-4 h-4 text-indigo-600 rounded"
                          />
                          <span className="text-sm text-slate-700">{website.name}</span>
                        </label>
                      ))
                    )}
                  </div>
                </div>

                <div>
                  <Label>Team Member Emails</Label>
                  <div className="space-y-2" data-testid="member-emails">
                    {formData.member_emails.map((email, index) => (
                      <div key={index} className="flex gap-2">
                        <Input
                          type="email"
                          placeholder="member@example.com"
                          value={email}
                          onChange={(e) => updateEmail(index, e.target.value)}
                          data-testid={`email-input-${index}`}
                        />
                        {formData.member_emails.length > 1 && (
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => removeEmail(index)}
                            data-testid={`remove-email-${index}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        )}
                      </div>
                    ))}
                    <Button
                      type="button"
                      variant="outline"
                      onClick={addEmailField}
                      className="w-full"
                      data-testid="add-email-btn"
                    >
                      <Plus className="w-4 h-4 mr-2" />
                      Add Email
                    </Button>
                  </div>
                </div>

                <Button type="submit" className="w-full" disabled={isLoading} data-testid="submit-group-btn">
                  {isLoading ? 'Saving...' : editingGroup ? 'Update Group' : 'Create Group'}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {/* Groups Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {groups.map((group, idx) => (
            <Card key={group.group_id} className="p-6 bg-white rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow" data-testid={`group-card-${idx}`}>
              <div className="flex items-start justify-between mb-4">
                <Users className="w-8 h-8 text-indigo-500" strokeWidth={1.5} />
                <div className="flex gap-2">
                  <Button variant="ghost" size="icon" onClick={() => handleEdit(group)} data-testid={`edit-group-btn-${idx}`}>
                    <Edit className="w-4 h-4" />
                  </Button>
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    onClick={() => handleDelete(group.group_id, group.name)}
                    className="text-rose-600 hover:text-rose-700"
                    data-testid={`delete-group-btn-${idx}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>
              
              <h3 className="text-lg font-semibold text-slate-900 mb-3">{group.name}</h3>
              
              <div className="mb-3">
                <p className="text-xs text-slate-500 mb-2">Websites ({group.website_ids.length})</p>
                <div className="flex flex-wrap gap-1">
                  {group.website_ids.length === 0 ? (
                    <span className="text-xs text-slate-400">No websites</span>
                  ) : (
                    group.website_ids.map((websiteId, wIdx) => (
                      <Badge key={websiteId} variant="secondary" className="text-xs" data-testid={`group-website-${idx}-${wIdx}`}>
                        {getWebsiteName(websiteId)}
                      </Badge>
                    ))
                  )}
                </div>
              </div>
              
              <div>
                <p className="text-xs text-slate-500 mb-2">Members ({group.member_emails.length})</p>
                <div className="space-y-1">
                  {group.member_emails.length === 0 ? (
                    <span className="text-xs text-slate-400">No members</span>
                  ) : (
                    group.member_emails.slice(0, 3).map((email, eIdx) => (
                      <p key={eIdx} className="text-xs text-slate-600 truncate" data-testid={`group-member-${idx}-${eIdx}`}>{email}</p>
                    ))
                  )}
                  {group.member_emails.length > 3 && (
                    <p className="text-xs text-slate-500">+{group.member_emails.length - 3} more</p>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>

        {groups.length === 0 && (
          <Card className="p-12 bg-white rounded-2xl border border-slate-100 shadow-sm text-center" data-testid="no-groups-message">
            <Users className="w-12 h-12 text-slate-400 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-slate-900 mb-2">No groups yet</h3>
            <p className="text-sm text-slate-600">Create groups to organize websites and manage team notifications</p>
          </Card>
        )}
      </div>
    </div>
  );
}
