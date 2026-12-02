import { useCallback, useState } from 'react';
import api from '../../../services/api';
import { useAuth } from '../../../context/AuthContext';
import { useToast } from '../../ui/Feedback';
import { openResultReport } from '../../../utils/resultReport';
import useExamPrefs from './useExamPrefs';

/* Returns download(attemptId, detail) which opens the printable result card */
export default function useResultDownload(role) {
  const { user } = useAuth();
  const toast = useToast();
  const { lang } = useExamPrefs();
  const [busyId, setBusyId] = useState(null);

  const download = useCallback(async (attemptId, detail = 'mistakes', preloaded) => {
    setBusyId(attemptId);
    try {
      await openResultReport(
        async () => preloaded || (await api.get(`/${role}/attempts/${attemptId}/review`)).data.data,
        { name: user?.name, lang, detail },
      );
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Could not prepare the result');
    } finally {
      setBusyId(null);
    }
  }, [role, user, lang, toast]);

  return { download, busyId };
}
