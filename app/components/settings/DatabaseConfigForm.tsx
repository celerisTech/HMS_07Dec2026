'use client';

import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { DatabaseConfigSchema, type DatabaseConfig } from '@/lib/config-types';

export default function DatabaseConfigForm() {
    const [isLoading, setIsLoading] = useState(false);
    const [isTesting, setIsTesting] = useState(false);
    const [configPath, setConfigPath] = useState<string>('');

    const {
        register,
        handleSubmit,
        formState: { errors },
        reset,
        getValues,
    } = useForm<DatabaseConfig>({
        resolver: zodResolver(DatabaseConfigSchema),
        defaultValues: {
            host: 'localhost',
            port: 3306,
            username: 'root',
            password: '',
            database: 'hospital_management_db',
        },
    });

    // Load current configuration on mount
    useEffect(() => {
        loadConfig();
    }, []);

    const loadConfig = async () => {
        try {
            const electronApi = (window as any).electronAPI;
            if (typeof window !== 'undefined' && electronApi && electronApi.config) {
                const config = await electronApi.config.get();
                const path = await electronApi.config.getPath();
                setConfigPath(path);
                reset(config.database);
            }
        } catch (error) {
            console.error('Error loading config:', error);
        }
    };

    const testConnection = async () => {
        setIsTesting(true);
        try {
            const dbConfig = getValues();
            const electronApi = (window as any).electronAPI;

            if (typeof window !== 'undefined' && electronApi && electronApi.config) {
                const result = await electronApi.config.testConnection(dbConfig);

                if (result.success) {
                    toast.success('Connection successful!');
                } else {
                    toast.error(`Connection failed: ${result.error || 'Unknown error'}`);
                }
            }
        } catch (error) {
            toast.error('Error testing connection');
            console.error(error);
        } finally {
            setIsTesting(false);
        }
    };

    const onSubmit = async (data: DatabaseConfig) => {
        setIsLoading(true);
        try {
            const electronApi = (window as any).electronAPI;
            if (typeof window !== 'undefined' && electronApi && electronApi.config) {
                const config = await electronApi.config.get();
                const updatedConfig = {
                    ...config,
                    database: data,
                };

                const result = await electronApi.config.save(updatedConfig);

                if (result.success) {
                    toast.success('Configuration saved successfully!');
                    toast('Please restart the application for changes to take effect', {
                        icon: 'ℹ️',
                        duration: 5000,
                    });
                } else {
                    toast.error(`Failed to save: ${result.error}`);
                }
            }
        } catch (error) {
            toast.error('Error saving configuration');
            console.error(error);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="max-w-2xl mx-auto p-6">
            <div className="bg-white rounded-lg shadow-lg p-8">
                <h2 className="text-2xl font-bold text-gray-900 mb-6">
                    Database Configuration
                </h2>

                {configPath && (
                    <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                        <p className="text-sm text-gray-700">
                            <span className="font-semibold">Config file location:</span>
                            <br />
                            <code className="text-xs text-blue-800 break-all">{configPath}</code>
                        </p>
                    </div>
                )}

                <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
                    {/* Host */}
                    <div>
                        <label htmlFor="host" className="block text-sm font-medium text-gray-700 mb-2">
                            Database Host <span className="text-red-500">*</span>
                        </label>
                        <input
                            {...register('host')}
                            type="text"
                            id="host"
                            placeholder="localhost or 192.168.1.100"
                            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        />
                        {errors.host && (
                            <p className="mt-1 text-sm text-red-600">{errors.host.message}</p>
                        )}
                        <p className="mt-1 text-xs text-gray-500">
                            Use 'localhost' for local database or IP address for remote database (e.g., 192.168.1.100)
                        </p>
                    </div>

                    {/* Port */}
                    <div>
                        <label htmlFor="port" className="block text-sm font-medium text-gray-700 mb-2">
                            Port <span className="text-red-500">*</span>
                        </label>
                        <input
                            {...register('port', { valueAsNumber: true })}
                            type="number"
                            id="port"
                            placeholder="3306"
                            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        />
                        {errors.port && (
                            <p className="mt-1 text-sm text-red-600">{errors.port.message}</p>
                        )}
                    </div>

                    {/* Username */}
                    <div>
                        <label htmlFor="username" className="block text-sm font-medium text-gray-700 mb-2">
                            Username <span className="text-red-500">*</span>
                        </label>
                        <input
                            {...register('username')}
                            type="text"
                            id="username"
                            placeholder="root"
                            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        />
                        {errors.username && (
                            <p className="mt-1 text-sm text-red-600">{errors.username.message}</p>
                        )}
                    </div>

                    {/* Password */}
                    <div>
                        <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-2">
                            Password
                        </label>
                        <input
                            {...register('password')}
                            type="password"
                            id="password"
                            placeholder="Leave empty if no password"
                            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        />
                        {errors.password && (
                            <p className="mt-1 text-sm text-red-600">{errors.password.message}</p>
                        )}
                    </div>

                    {/* Database Name */}
                    <div>
                        <label htmlFor="database" className="block text-sm font-medium text-gray-700 mb-2">
                            Database Name <span className="text-red-500">*</span>
                        </label>
                        <input
                            {...register('database')}
                            type="text"
                            id="database"
                            placeholder="hospital_management_db"
                            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        />
                        {errors.database && (
                            <p className="mt-1 text-sm text-red-600">{errors.database.message}</p>
                        )}
                    </div>

                    {/* Action Buttons */}
                    <div className="flex gap-4 pt-4">
                        <button
                            type="button"
                            onClick={testConnection}
                            disabled={isTesting}
                            className="flex-1 px-6 py-3 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
                        >
                            {isTesting ? 'Testing...' : 'Test Connection'}
                        </button>
                        <button
                            type="submit"
                            disabled={isLoading}
                            className="flex-1 px-6 py-3 bg-green-600 text-white rounded-lg font-medium hover:bg-green-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
                        >
                            {isLoading ? 'Saving...' : 'Save Configuration'}
                        </button>
                    </div>
                </form>

                <div className="mt-6 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
                    <h3 className="text-sm font-semibold text-yellow-900 mb-2">
                        ⚠️ Important Notes:
                    </h3>
                    <ul className="text-xs text-yellow-800 space-y-1 list-disc list-inside">
                        <li>Test the connection before saving to ensure settings are correct</li>
                        <li>You must restart the application after changing database settings</li>
                        <li>For remote database, ensure MySQL is configured to accept remote connections</li>
                        <li>Make sure the database exists before connecting</li>
                    </ul>
                </div>
            </div>
        </div>
    );
}
