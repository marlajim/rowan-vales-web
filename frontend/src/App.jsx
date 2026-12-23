import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import NuevoVale from './pages/NuevoVale';
import Historico from './pages/Historico';

export default function App() {
  return <Layout><Routes><Route path="/" element={<Navigate to="/historico" replace/>}/><Route path="/nuevo" element={<NuevoVale/>}/><Route path="/historico" element={<Historico/>}/><Route path="*" element={<Navigate to="/historico" replace/>}/></Routes></Layout>;
}