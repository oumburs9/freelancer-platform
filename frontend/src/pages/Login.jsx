import React, { useState } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { ROLE } from '../lib/helpers';
import { login } from '../lib/api';
import { Header } from '../components/Header';
import { Footer } from '../components/Footer';

export default function Login({ onLogin }) {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [isAdminMode, setIsAdminMode] = useState(false);
    const navigate = useNavigate();
    const location = useLocation();
    const successMessage = location.state?.message;

    const handleLogin = async (e) => {
        e.preventDefault();
        setError('');

        try {
            const { role, user } = await login(email, password);
            // check if role matches mode
            if (isAdminMode && role !== ROLE.ADMIN) {
                setError("Not an admin account");
                return;
            }
            onLogin(role, user);
            navigate('/dashboard');
        } catch (err) {
            setError('Invalid email or password');
        }
    };

    // Auto-fill admin creds for demo convenience when toggled
    const toggleAdmin = () => {
        setIsAdminMode(!isAdminMode);
        if (!isAdminMode) {
            setEmail('admin@vcas.com');
            setPassword('admin1234');
        } else {
            setEmail('');
            setPassword('');
        }
    }

    return (
        <div className="min-h-screen bg-zinc-50 flex flex-col font-sans text-zinc-900">
            <Header onLoginClick={toggleAdmin} />
            <main className="flex-1 flex items-center justify-center p-4">
                <div className="w-full max-w-md bg-white rounded-3xl shadow-xl border border-zinc-100 overflow-hidden">
                    <div className="px-8 py-10">
                        <div className="text-center mb-8">
                            <h1 className="text-2xl font-bold text-zinc-900">
                                {isAdminMode ? "Admin Portal" : "Freelancer Login"}
                            </h1>
                            <p className="text-sm text-zinc-500 mt-2">
                                {isAdminMode ? "Manage projects and approve clips" : "Sign in to access your dashboard"}
                            </p>
                        </div>

                        {successMessage && (
                            <div className="mb-6 p-3 rounded-xl bg-green-50 border border-green-100 text-sm text-green-600 text-center font-medium">
                                {successMessage}
                            </div>
                        )}

                        {error && (
                            <div className="mb-6 p-3 rounded-xl bg-red-50 border border-red-100 text-sm text-red-600 text-center">
                                {error}
                            </div>
                        )}

                        <form onSubmit={handleLogin} className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-zinc-700 mb-1">Email</label>
                                <input
                                    type="email"
                                    required
                                    className="w-full rounded-xl border border-zinc-200 px-4 py-2.5 outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-zinc-700 mb-1">Password</label>
                                <input
                                    type="password"
                                    required
                                    className="w-full rounded-xl border border-zinc-200 px-4 py-2.5 outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                />
                            </div>
                            <Button variant={isAdminMode ? "gradient-primary" : "primary"} className="w-full py-3 text-base">
                                {isAdminMode ? "Enter Dashboard" : "Sign In"}
                            </Button>
                        </form>
                    </div>
                    <div className="bg-zinc-50 px-8 py-6 text-center text-sm border-t border-zinc-100">
                        <span className="text-zinc-600">Don't have an account?</span>{' '}
                        <Link to="/signup" className="font-semibold text-indigo-600 hover:text-indigo-700">
                            Sign up as Freelancer
                        </Link>
                    </div>
                </div>
            </main>
            <Footer />
        </div>
    );
}
