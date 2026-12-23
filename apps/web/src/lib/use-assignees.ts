'use client';

import { useQuery } from '@tanstack/react-query';
import { assigneesOptions } from './api/assignees';
import { browserApi } from './api/client';

export const useAssignees = ({ enabled = true } = {}) =>
  useQuery({ ...assigneesOptions(browserApi), enabled });
