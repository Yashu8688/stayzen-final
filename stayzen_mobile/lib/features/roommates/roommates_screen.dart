import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../../services/stayzen_repository.dart';

class RoommatesScreen extends StatefulWidget {
  const RoommatesScreen({super.key});

  @override
  State<RoommatesScreen> createState() => _RoommatesScreenState();
}

class _RoommatesScreenState extends State<RoommatesScreen> {
  final _repo = StayZenRepository();

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;

    return DefaultTabController(
      length: 2,
      child: Scaffold(
        appBar: AppBar(
          title: const Text('Residency Network', style: TextStyle(fontWeight: FontWeight.w900)),
          bottom: const TabBar(
            tabs: [
              Tab(text: 'Browse'),
              Tab(text: 'Requests'),
            ],
            labelStyle: TextStyle(fontWeight: FontWeight.w800),
          ),
          actions: [
            IconButton(
              onPressed: () => _showCreateRequestModal(context),
              icon: const Icon(Icons.add_circle_outline),
              tooltip: 'Find a Roommate',
            ),
          ],
        ),
        body: TabBarView(
          children: [
            _BrowseTab(repo: _repo),
            _RequestsTab(repo: _repo),
          ],
        ),
      ),
    );
  }

  void _showCreateRequestModal(BuildContext context) {
    // Implementation for creating request
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      builder: (context) => DraggableScrollableSheet(
        initialChildSize: 0.9,
        maxChildSize: 0.95,
        minChildSize: 0.5,
        expand: false,
        builder: (context, scrollController) => _CreateRequestForm(repo: _repo),
      ),
    );
  }
}

class _BrowseTab extends StatelessWidget {
  const _BrowseTab({required this.repo});
  final StayZenRepository repo;

  @override
  Widget build(BuildContext context) {
    return StreamBuilder<List<Map<String, dynamic>>>(
      stream: repo.watchRoommateRequests(),
      builder: (context, snap) {
        if (!snap.hasData) return const Center(child: CircularProgressIndicator());
        final requests = snap.data!;
        if (requests.isEmpty) {
          return const Center(child: Text('No roommate requests found.'));
        }
        return ListView.builder(
          padding: const EdgeInsets.all(16),
          itemCount: requests.length,
          itemBuilder: (context, index) {
            final req = requests[index];
            return _RoommateCard(request: req, repo: repo);
          },
        );
      },
    );
  }
}

class _RequestsTab extends StatelessWidget {
  const _RequestsTab({required this.repo});
  final StayZenRepository repo;

  @override
  Widget build(BuildContext context) {
    return StreamBuilder<List<Map<String, dynamic>>>(
      stream: repo.watchPendingChatRequests(),
      builder: (context, snap) {
        if (!snap.hasData) return const Center(child: CircularProgressIndicator());
        final requests = snap.data!;
        if (requests.isEmpty) {
          return const Center(child: Text('No pending requests.'));
        }
        return ListView.builder(
          padding: const EdgeInsets.all(16),
          itemCount: requests.length,
          itemBuilder: (context, index) {
            final req = requests[index];
            return Card(
              margin: const EdgeInsets.only(bottom: 12),
              child: ListTile(
                title: Text('${req['senderName']} wants to chat'),
                subtitle: Text('About: ${req['propertyName']}'),
                trailing: ElevatedButton(
                  onPressed: () => repo.acceptChatRequest(req['id'], req),
                  child: const Text('Accept'),
                ),
              ),
            );
          },
        );
      },
    );
  }
}

class _RoommateCard extends StatelessWidget {
  const _RoommateCard({required this.request, required this.repo});
  final Map<String, dynamic> request;
  final StayZenRepository repo;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final user = FirebaseAuth.instance.currentUser;

    return Card(
      margin: const EdgeInsets.only(bottom: 16),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
      clipBehavior: Clip.antiAlias,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (request['propertyImage'] != null)
            Image.network(
              request['propertyImage'],
              height: 180,
              width: double.infinity,
              fit: BoxFit.cover,
            ),
          Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    CircleAvatar(
                      backgroundImage: NetworkImage(
                        'https://api.dicebear.com/7.x/avataaars/svg?seed=${request['userEmail']}',
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            request['userName'] ?? 'Resident',
                            style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 16),
                          ),
                          Text(
                            request['location'] ?? 'StayZen Residence',
                            style: TextStyle(color: cs.onSurfaceVariant, fontWeight: FontWeight.w600, fontSize: 13),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    _Chip(icon: Icons.people_outline, label: request['sharingType'] ?? 'Sharing'),
                    _Chip(icon: Icons.work_outline, label: request['posterOccupation'] ?? 'Resident'),
                    _Chip(icon: Icons.wc, label: 'Seeking: ${request['preferredGender'] ?? 'Any'}'),
                  ],
                ),
                const SizedBox(height: 12),
                Text(
                  request['description'] ?? '',
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(color: cs.onSurfaceVariant),
                ),
                const SizedBox(height: 16),
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text(
                      '₹${request['rent'] ?? 'Negotiable'}',
                      style: TextStyle(fontWeight: FontWeight.w900, fontSize: 18, color: cs.primary),
                    ),
                    if (user?.uid != request['userId'])
                      FilledButton.icon(
                        onPressed: () async {
                          await repo.requestChat(request);
                          if (context.mounted) {
                            ScaffoldMessenger.of(context).showSnackBar(
                              const SnackBar(content: Text('Chat request sent!')),
                            );
                          }
                        },
                        icon: const Icon(Icons.chat_bubble_outline, size: 18),
                        label: const Text('Chat'),
                      ),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _Chip extends StatelessWidget {
  const _Chip({required this.icon, required this.label});
  final IconData icon;
  final String label;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
      decoration: BoxDecoration(
        color: cs.surfaceVariant.withOpacity(0.5),
        borderRadius: BorderRadius.circular(10),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 14, color: cs.onSurfaceVariant),
          const SizedBox(width: 6),
          Text(label, style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: cs.onSurfaceVariant)),
        ],
      ),
    );
  }
}

class _CreateRequestForm extends StatefulWidget {
  const _CreateRequestForm({required this.repo});
  final StayZenRepository repo;

  @override
  State<_CreateRequestForm> createState() => _CreateRequestFormState();
}

class _CreateRequestFormState extends State<_CreateRequestForm> {
  final _formKey = GlobalKey<FormState>();
  final _name = TextEditingController();
  final _phone = TextEditingController();
  final _property = TextEditingController();
  final _location = TextEditingController();
  final _rent = TextEditingController();
  final _desc = TextEditingController();
  String _sharing = '2x Sharing';
  String _gender = 'Male';
  String _pref = 'Any';
  bool _loading = false;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.fromLTRB(16, 16, 16, MediaQuery.of(context).viewInsets.bottom + 16),
      child: Form(
        key: _formKey,
        child: ListView(
          children: [
            const Text('Post Roommate Request', style: TextStyle(fontWeight: FontWeight.w900, fontSize: 20)),
            const SizedBox(height: 20),
            TextFormField(controller: _name, decoration: const InputDecoration(labelText: 'Real Name')).required(required: true),
            TextFormField(controller: _phone, decoration: const InputDecoration(labelText: 'Phone Number (Admin Only)'), keyboardType: TextInputType.phone),
            TextFormField(controller: _property, decoration: const InputDecoration(labelText: 'Property Name')),
            TextFormField(controller: _location, decoration: const InputDecoration(labelText: 'Location')),
            const SizedBox(height: 12),
            DropdownButtonFormField<String>(
              value: _sharing,
              items: ['1x Private', '2x Sharing', '3x Sharing', '4x Sharing'].map((e) => DropdownMenuItem(value: e, child: Text(e))).toList(),
              onChanged: (v) => setState(() => _sharing = v!),
              decoration: const InputDecoration(labelText: 'Sharing Type'),
            ),
            const SizedBox(height: 12),
            TextFormField(controller: _rent, decoration: const InputDecoration(labelText: 'Rent Budget'), keyboardType: TextInputType.number),
            TextFormField(controller: _desc, decoration: const InputDecoration(labelText: 'About yourself/Rules'), maxLines: 3),
            const SizedBox(height: 24),
            FilledButton(
              onPressed: _loading ? null : _submit,
              child: Text(_loading ? 'Posting...' : 'Broadcast Request'),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() => _loading = true);
    try {
      await widget.repo.createRoommateRequest({
        'userName': _name.text,
        'phoneNumber': _phone.text,
        'propertyName': _property.text,
        'location': _location.text,
        'sharingType': _sharing,
        'rent': _rent.text,
        'description': _desc.text,
        'posterGender': _gender,
        'preferredGender': _pref,
        'userEmail': FirebaseAuth.instance.currentUser?.email,
      });
      if (mounted) Navigator.pop(context);
    } catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }
}

extension on TextFormField {
  TextFormField required({bool required = true}) {
    return this; // Placeholder for validation logic
  }
}
