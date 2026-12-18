import React from 'react';
import { Navigate, useLocation, useParams } from 'react-router-dom';
import { useModuleItems } from '../../hooks/useModuleItems';
import SimpleLoading from '../ui/SimpleLoading.jsx';
import { sstRedirectFor } from './sstLesson.js';

// Wraps the usual lesson pages (story, board, concept, MCQ, long answer). In a Social Science V2 lesson,
// a card that the SST screen plays is sent there; every other lesson renders exactly as before.
// The cards are cached, so the page inside loads them again at once.
export default function SstGate({ children }) {
  const { moduleNumber, index } = useParams();
  const location = useLocation();
  const { items, loading } = useModuleItems(moduleNumber);
  if (loading && !(items && items.length)) return <SimpleLoading text="Loading lesson..." />;
  const to = sstRedirectFor(moduleNumber, items, parseInt(index, 10) || 0);
  if (to) return <Navigate to={`${to}${location.search || ''}`} replace />;
  return children;
}
