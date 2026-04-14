import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:go_router/go_router.dart';
import 'package:google_sign_in/google_sign_in.dart';

class AuthScreen extends StatefulWidget {
  const AuthScreen({super.key});

  @override
  State<AuthScreen> createState() => _AuthScreenState();
}

class _AuthScreenState extends State<AuthScreen> {
  bool _busy = false;
  String? _error;
  bool _isRegister = false;

  final _email = TextEditingController();
  final _password = TextEditingController();

  @override
  void dispose() {
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final router = GoRouter.of(context);

    return Scaffold(
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 22, 16, 16),
          children: [
            _AuthHeader(isRegister: _isRegister),
            const SizedBox(height: 16),
            if (_error != null)
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(12),
                  child: Row(
                    children: [
                      const Icon(Icons.error_outline),
                      const SizedBox(width: 10),
                      Expanded(child: Text(_error!)),
                    ],
                  ),
                ),
              ),
            const SizedBox(height: 14),
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  children: [
                    TextField(
                      controller: _email,
                      keyboardType: TextInputType.emailAddress,
                      autofillHints: const [AutofillHints.email],
                      decoration: const InputDecoration(
                        labelText: 'Email',
                        hintText: 'name@example.com',
                        prefixIcon: Icon(Icons.mail_outline),
                      ),
                    ),
                    const SizedBox(height: 12),
                    TextField(
                      controller: _password,
                      obscureText: true,
                      autofillHints: const [AutofillHints.password],
                      decoration: const InputDecoration(
                        labelText: 'Password',
                        hintText: '••••••••',
                        prefixIcon: Icon(Icons.lock_outline),
                      ),
                    ),
                    const SizedBox(height: 20),
                    SizedBox(
                      width: double.infinity,
                      child: FilledButton(
                        onPressed: _busy
                            ? null
                            : () async {
                                setState(() {
                                  _busy = true;
                                  _error = null;
                                });
                                try {
                                  final email = _email.text.trim();
                                  final pass = _password.text;
                                  if (email.isEmpty || pass.length < 6) {
                                    throw Exception('Enter a valid email and 6+ char password.');
                                  }
                                  if (_isRegister) {
                                    await FirebaseAuth.instance.createUserWithEmailAndPassword(email: email, password: pass);
                                  } else {
                                    await FirebaseAuth.instance.signInWithEmailAndPassword(email: email, password: pass);
                                  }
                                  if (!mounted) return;
                                  router.go('/dashboard');
                                } on FirebaseAuthException catch (e) {
                                  setState(() => _error = e.message ?? e.code);
                                } catch (e) {
                                  setState(() => _error = e.toString());
                                } finally {
                                  if (mounted) setState(() => _busy = false);
                                }
                              },
                        child: Text(_busy ? 'Please wait…' : (_isRegister ? 'Create account' : 'Sign in')),
                      ),
                    ),
                    const SizedBox(height: 12),
                    SizedBox(
                      width: double.infinity,
                      child: OutlinedButton(
                        onPressed: _busy
                            ? null
                            : () => setState(() {
                                  _isRegister = !_isRegister;
                                  _error = null;
                                }),
                        child: Text(_isRegister ? 'I already have an account' : 'Create new account'),
                      ),
                    ),
                    const SizedBox(height: 16),
                    Row(
                      children: [
                        Expanded(child: Divider(color: cs.outlineVariant.withOpacity(0.5))),
                        Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 12),
                          child: Text('OR', style: TextStyle(color: cs.onSurfaceVariant.withOpacity(0.6), fontWeight: FontWeight.w800, fontSize: 12)),
                        ),
                        Expanded(child: Divider(color: cs.outlineVariant.withOpacity(0.5))),
                      ],
                    ),
                    const SizedBox(height: 16),
                    _GoogleButton(
                      busy: _busy,
                      onPressed: () async {
                        setState(() {
                          _busy = true;
                          _error = null;
                        });
                        try {
                          final googleSignIn = GoogleSignIn();
                          final acct = await googleSignIn.signIn();
                          if (acct == null) return;

                          final auth = await acct.authentication;
                          final cred = GoogleAuthProvider.credential(
                            idToken: auth.idToken,
                            accessToken: auth.accessToken,
                          );
                          await FirebaseAuth.instance.signInWithCredential(cred);

                          if (!mounted) return;
                          router.go('/dashboard');
                        } on FirebaseAuthException catch (e) {
                          setState(() => _error = e.message ?? e.code);
                        } catch (e) {
                          setState(() => _error = 'Google sign-in failed: $e');
                        } finally {
                          if (mounted) setState(() => _busy = false);
                        }
                      },
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 24),
            Center(
              child: Text(
                'By continuing, you agree to our Terms of Service',
                style: Theme.of(context).textTheme.labelSmall?.copyWith(
                      color: cs.onSurfaceVariant.withOpacity(0.7),
                      fontWeight: FontWeight.w600,
                    ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _AuthHeader extends StatelessWidget {
  const _AuthHeader({required this.isRegister});

  final bool isRegister;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;

    return Column(
      children: [
        const SizedBox(height: 40),
        Hero(
          tag: 'logo',
          child: SvgPicture.asset(
            'assets/images/logo.svg',
            width: 80,
            height: 80,
            colorFilter: ColorFilter.mode(cs.primary, BlendMode.srcIn),
          ),
        ),
        const SizedBox(height: 24),
        Text(
          'StayZen',
          style: Theme.of(context).textTheme.headlineLarge?.copyWith(
                fontWeight: FontWeight.w900,
                color: cs.primary,
                letterSpacing: -1.5,
              ),
        ),
        const SizedBox(height: 8),
        Text(
          isRegister ? 'Join our community' : 'Welcome back, traveler',
          style: TextStyle(
            color: cs.onSurfaceVariant,
            fontWeight: FontWeight.w700,
            fontSize: 16,
          ),
        ),
        const SizedBox(height: 32),
      ],
    );
  }
}

class _GoogleButton extends StatelessWidget {
  const _GoogleButton({required this.onPressed, required this.busy});

  final VoidCallback onPressed;
  final bool busy;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;

    return SizedBox(
      width: double.infinity,
      child: OutlinedButton.icon(
        onPressed: busy ? null : onPressed,
        style: OutlinedButton.styleFrom(
          padding: const EdgeInsets.symmetric(vertical: 12),
          side: BorderSide(color: cs.outlineVariant),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
        ),
        icon: Image.network(
          'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c1/Google_%22G%22_logo.svg/1024px-Google_%22G%22_logo.svg.png',
          width: 20,
          height: 20,
          errorBuilder: (context, error, stackTrace) => const Icon(Icons.account_circle, size: 20),
        ),
        label: Text(
          busy ? 'Please wait…' : 'Continue with Google',
          overflow: TextOverflow.ellipsis,
          style: TextStyle(color: cs.onSurface, fontWeight: FontWeight.w700),
        ),
      ),
    );
  }
}

