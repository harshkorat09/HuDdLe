import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';

export default function DashboardTest() {
  const { user } = useAuth();
  const [userRole, setUserRole] = useState(null);
  const [testResults, setTestResults] = useState({});

  useEffect(() => {
    const testRoutes = async () => {
      // List of routes to test
      const routes = [
        '/admin-dashboard',
        '/organizer-dashboard',
        '/create-event',
        '/request-organizer'
      ];

      const results = {};
      
      for (const route of routes) {
        try {
          const response = await fetch(route);
          results[route] = {
            accessible: response.ok,
            status: response.status
          };
        } catch (error) {
          results[route] = {
            accessible: false,
            error: error.message
          };
        }
      }

      setTestResults(results);
    };

    if (user) {
      testRoutes();
    }
  }, [user]);

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-6">Dashboard Access Test</h1>
      
      <div className="mb-4">
        <h2 className="text-lg font-semibold">Current User:</h2>
        <p>Email: {user?.email}</p>
        <p>Role: {userRole}</p>
      </div>

      <div className="space-y-4">
        <h2 className="text-lg font-semibold">Route Access Results:</h2>
        {Object.entries(testResults).map(([route, result]) => (
          <div key={route} className="border p-4 rounded">
            <p className="font-medium">{route}</p>
            <p className={`text-sm ${result.accessible ? 'text-green-600' : 'text-red-600'}`}>
              Status: {result.accessible ? 'Accessible' : 'Not Accessible'}
            </p>
            {result.error && (
              <p className="text-sm text-red-600">Error: {result.error}</p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
