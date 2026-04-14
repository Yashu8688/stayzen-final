import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

class HelpScreen extends StatelessWidget {
  const HelpScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;

    return Scaffold(
      appBar: AppBar(title: const Text('Help Center', style: TextStyle(fontWeight: FontWeight.w900))),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 100),
        children: [
          Container(
            padding: const EdgeInsets.all(24),
            decoration: BoxDecoration(
              color: cs.primary.withOpacity(0.05),
              borderRadius: BorderRadius.circular(20),
              border: Border.all(color: cs.primary.withOpacity(0.1)),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text('How can we help?', style: TextStyle(fontWeight: FontWeight.w900, fontSize: 24)),
                const SizedBox(height: 8),
                const Text('Search for answers or talk to our friendly team for any help you need.', style: TextStyle(color: Colors.grey, fontWeight: FontWeight.w600)),
                const SizedBox(height: 20),
                TextField(
                  decoration: InputDecoration(
                    hintText: 'Search for questions...',
                    prefixIcon: const Icon(Icons.search),
                    filled: true,
                    fillColor: Colors.white,
                    border: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: BorderSide.none),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 32),
          const Text('Common Questions', style: TextStyle(fontWeight: FontWeight.w900, fontSize: 18)),
          const SizedBox(height: 12),
          const _FaqTile(
            q: 'How do I book a stay on StayZen?',
            a: 'Simply browse properties on your dashboard, click on View Details, and then the Book Now button.',
          ),
          const _FaqTile(
            q: 'What is the advance payment for?',
            a: 'The advance payment is a security deposit that confirms your booking and is adjusted in your first month’s rent.',
          ),
          const _FaqTile(
            q: 'Is my stay verified?',
            a: 'Yes, every property on StayZen undergoes a 27-point verification process for safety and quality.',
          ),
          const SizedBox(height: 32),
          const Text('Contact Us', style: TextStyle(fontWeight: FontWeight.w900, fontSize: 18)),
          const SizedBox(height: 12),
          _ContactCard(
            icon: Icons.chat_bubble_outline,
            title: 'WhatsApp Support',
            subtitle: 'Quick answers for your stays',
            onTap: () => _launchURL('https://wa.me/919876543210'),
          ),
          _ContactCard(
            icon: Icons.phone_outlined,
            title: 'Call Us',
            subtitle: '24/7 Helpline for residents',
            onTap: () => _launchURL('tel:+919876543210'),
          ),
          _ContactCard(
            icon: Icons.mail_outline,
            title: 'Email Team',
            subtitle: 'For general & business queries',
            onTap: () => _launchURL('mailto:support@stayzen.in'),
          ),
        ],
      ),
    );
  }

  Future<void> _launchURL(String url) async {
    final uri = Uri.parse(url);
    if (!await launchUrl(uri, mode: LaunchMode.externalApplication)) {
      debugPrint('Could not launch $url');
    }
  }
}

class _FaqTile extends StatelessWidget {
  const _FaqTile({required this.q, required this.a});
  final String q;
  final String a;

  @override
  Widget build(BuildContext context) {
    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
      child: ExpansionTile(
        title: Text(q, style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 14)),
        childrenPadding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
        tilePadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
        children: [Text(a, style: const TextStyle(height: 1.5, color: Colors.grey))],
      ),
    );
  }
}

class _ContactCard extends StatelessWidget {
  const _ContactCard({required this.icon, required this.title, required this.subtitle, required this.onTap});
  final IconData icon;
  final String title;
  final String subtitle;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Card(
      margin: const EdgeInsets.only(bottom: 16),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
      child: ListTile(
        leading: CircleAvatar(backgroundColor: cs.primary.withOpacity(0.1), child: Icon(icon, color: cs.primary, size: 20)),
        title: Text(title, style: const TextStyle(fontWeight: FontWeight.w900)),
        subtitle: Text(subtitle, style: const TextStyle(fontSize: 12)),
        onTap: onTap,
        trailing: const Icon(Icons.chevron_right, size: 18),
      ),
    );
  }
}
