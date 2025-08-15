// src/App.tsx

import React, { useState, useEffect } from 'react';
import Sidebar from './components/Sidebar';
import { fetchJiraStories, fetchJiraStoryDetails, JiraStory } from './api/jiraClient';
import { generateSyntheticData } from './api/syntheticDataClient';
import SyntheticDataModal from './components/SyntheticDataModal';
import SyntheticDataReviewModal from './components/SyntheticDataReviewModal';
import logo from './assets/concentrix-image.png';
import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { FaRegCopy, FaFileCsv, FaQuestionCircle } from 'react-icons/fa';
import TestmoCredentialsModal from './components/TestmoCredentialsModal';

const App: React.FC = () => {
  // Testmo credentials modal state (must be inside component)
  const [testmoModalOpen, setTestmoModalOpen] = useState(false);
  const [testmoExportLoading, setTestmoExportLoading] = useState(false);
  const [testmoExportError, setTestmoExportError] = useState<string | undefined>(undefined);
  // Store reference to saved CSV file for Testmo export
  const [testmoCsvFile, setTestmoCsvFile] = useState<string | null>(null);
  const [stories, setStories] = useState<JiraStory[]>([]);
  const [jiraProjects, setJiraProjects] = useState<any[]>([]);
  const [selectedProject, setSelectedProject] = useState<string>('');
  const [selectedStoryIds, setSelectedStoryIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedDetails, setSelectedDetails] = useState<JiraStory[]>([]);
  const [testData, setTestData] = useState<string>('');
  const [testDataError, setTestDataError] = useState<string>('');
  const [aiPrompts, setAiPrompts] = useState<string[]>([]);
  const [testmoCases, setTestmoCases] = useState<string[]>([]);
  const [generating, setGenerating] = useState(false);
  const [applicationType, setApplicationType] = useState<string>('Web/Browser');
  const [sourceType, setSourceType] = useState<'jira' | 'file'>('jira');
  // REST API Swagger/OpenAPI state
  const [swaggerFile, setSwaggerFile] = useState<File | null>(null);
  const [swaggerUrl, setSwaggerUrl] = useState<string>('');
  const [swaggerFileName, setSwaggerFileName] = useState<string>('');
  // Wireframe state for UI applications
  const [wireframeFile, setWireframeFile] = useState<File | null>(null);
  const [wireframeFileName, setWireframeFileName] = useState<string>('');
  const [wireframeUrl, setWireframeUrl] = useState<string>('');
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [parsedRequirements, setParsedRequirements] = useState<any[]>([]);
  const [userPrompt, setUserPrompt] = useState<string>('');
  const [syntheticDataSelections, setSyntheticDataSelections] = useState<{ [key: string]: boolean }>({});
  // Synthetic Data Modal State
  const [syntheticModalOpen, setSyntheticModalOpen] = useState(false);
  const [syntheticModalRequirement, setSyntheticModalRequirement] = useState<string>('');
  const [syntheticModalPrompt, setSyntheticModalPrompt] = useState<string>('');
  const [syntheticModalResult, setSyntheticModalResult] = useState<string>('');
  const [syntheticModalLoading, setSyntheticModalLoading] = useState(false);
  // Per-requirement custom AI instructions for synthetic data
  const [syntheticInstructionsMap, setSyntheticInstructionsMap] = useState<{ [id: string]: string }>({});
  // Synthetic Data Review Modal State
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [reviewSyntheticDataMap, setReviewSyntheticDataMap] = useState<{ [id: string]: string }>({});
  const [reviewRequirements, setReviewRequirements] = useState<{ id: string; label: string }[]>([]);
  const [reviewLoading, setReviewLoading] = useState(false);
  // Per-story/requirement loading and error state
  const [syntheticLoading, setSyntheticLoading] = useState<{ [id: string]: boolean }>({});
  const [syntheticError, setSyntheticError] = useState<{ [id: string]: string }>({});
  const [testCaseLoading, setTestCaseLoading] = useState<{ [id: string]: boolean }>({});
  const [testCaseError, setTestCaseError] = useState<{ [id: string]: string }>({});
  // Helper to build synthetic data prompt, including custom instructions if present
  const buildSyntheticPrompt = (req: any, count = 10, format = 'JSON', customInstructions?: string) => {
    const base = req.summary || req.title || req;
    let prompt = `Generate ${count} synthetic data records in ${format} format for the following requirement/story:\n"${base}"\nAdditional instructions: Data should be realistic and suitable for testing. Include edge cases if possible.`;
    if (customInstructions && customInstructions.trim()) {
      prompt += `\nUser Instructions: ${customInstructions.trim()}`;
    }
    return prompt;
  };

  // Handler to open modal for Jira story or file requirement
  const handleOpenSyntheticModal = (req: any, id?: string) => {
    const reqId = id || (sourceType === 'jira' ? req.id : undefined);
    const customInstructions = reqId ? syntheticInstructionsMap[reqId] : '';
    const prompt = buildSyntheticPrompt(req, 10, 'JSON', customInstructions);
    setSyntheticModalRequirement(req.summary || req.title || req);
    setSyntheticModalPrompt(prompt);
    setSyntheticModalResult('');
    setSyntheticModalOpen(true);
  };

  // Handler to generate synthetic data
  const handleGenerateSyntheticData = async (prompt: string) => {
    setSyntheticModalLoading(true);
    setSyntheticModalResult('');
    try {
      const res = await generateSyntheticData(prompt);
      setSyntheticModalResult(res.synthetic_data);
    } catch (err: any) {
      setSyntheticModalResult('Error generating synthetic data: ' + (err.message || err.toString()));
    }
    setSyntheticModalLoading(false);
  };

  const loadStories = async (projectKey?: string) => {
    setLoading(true);
    try {
      let url = '/api/jira/stories';
      if (projectKey) {
        url += `?projectKey=${encodeURIComponent(projectKey)}`;
      }
      const res = await fetch(url);
      if (!res.ok) throw new Error('Failed to fetch stories');
      const data = await res.json();
      setStories(data.stories || []);
    } catch (err) {
      toast.error('Failed to load Jira stories: ' + (err as Error).message);
    }
    setLoading(false);
  };

  // Fetch Jira projects when Jira is selected
  useEffect(() => {
    if (sourceType === 'jira') {
      (async () => {
        try {
          const res = await fetch('/api/jira/projects');
          if (!res.ok) throw new Error('Failed to fetch Jira projects');
          const data = await res.json();
          setJiraProjects(data);
          if (data.length > 0) setSelectedProject(data[0].key);
        } catch (err) {
          toast.error('Failed to load Jira projects: ' + (err as Error).message);
        }
      })();
    }
  }, [sourceType]);

  // Fetch stories when project changes
  useEffect(() => {
    if (sourceType === 'jira' && selectedProject) {
      loadStories(selectedProject);
    }
  }, [sourceType, selectedProject]);

  const handleSelectStory = async (id: string) => {
    let newSelected: string[];
    if (selectedStoryIds.includes(id)) {
      newSelected = selectedStoryIds.filter(sid => sid !== id);
    } else {
      newSelected = [...selectedStoryIds, id];
    }
    setSelectedStoryIds(newSelected);

    if (newSelected.length > 0) {
      try {
        const details = await fetchJiraStoryDetails(newSelected);
        console.log('Fetched story details:', details);
        setSelectedDetails(details);
      } catch (err) {
        console.error('Error fetching story details:', err);
        setSelectedDetails([]);
      }
    } else {
      setSelectedDetails([]);
    }
  };

  const handleTestDataChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setTestData(e.target.value);
    setTestDataError('');
  };

  const handleTestDataFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        setTestData(event.target?.result as string || '');
        setTestDataError('');
      } catch (err) {
        setTestDataError('Failed to read file');
      }
    };
    reader.readAsText(file);
  };

  // Clear test data and error
  const handleClearTestData = () => {
    setTestData('');
    setTestDataError('');
  };

  const handleApplicationTypeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setApplicationType(e.target.value);
    // Reset Swagger state if not REST API
    if (e.target.value !== 'REST API') {
      setSwaggerFile(null);
      setSwaggerUrl('');
      setSwaggerFileName('');
    }
    // Reset wireframe state if not UI app
    if (e.target.value !== 'Web/Browser' && e.target.value !== 'Mobile App') {
      setWireframeFile(null);
      setWireframeFileName('');
      setWireframeUrl('');
    }
  };
  // Handle wireframe file upload
  const handleWireframeFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setWireframeFile(file);
    setWireframeFileName(file.name);
    setWireframeUrl(''); // Clear URL if file is uploaded
  };

  // Handle Swagger file upload
  const handleSwaggerFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSwaggerFile(file);
    setSwaggerFileName(file.name);
    setSwaggerUrl(''); // Clear URL if file is uploaded
  };

  const handleGenerateTestCases = async () => {
    setGenerating(true);
    setTestmoCases([]);
    setAiPrompts([]);
    setTestCaseLoading({});
    setTestCaseError({});
    setSyntheticLoading({});
    setSyntheticError({});
    // 1. Gather all items needing synthetic data
    const items = sourceType === 'jira' ? selectedDetails : parsedRequirements;
    const syntheticIds = items
      .map((item, idx) => sourceType === 'jira' ? item.id : `file-${idx}`)
      .filter(id => syntheticDataSelections[id]);
    if (syntheticIds.length > 0) {
      // 2. Generate synthetic data for all selected
      const syntheticDataMap: { [id: string]: string } = {};
      for (let i = 0; i < items.length; ++i) {
        const item = items[i];
        const id = sourceType === 'jira' ? item.id : `file-${i}`;
        if (syntheticDataSelections[id]) {
          setSyntheticLoading(prev => ({ ...prev, [id]: true }));
          setSyntheticError(prev => ({ ...prev, [id]: '' }));
          try {
            const customInstructions = syntheticInstructionsMap[id] || '';
            const syntheticPrompt = buildSyntheticPrompt(item, 10, 'JSON', customInstructions);
            const syntheticRes = await generateSyntheticData(syntheticPrompt);
            syntheticDataMap[id] = syntheticRes.synthetic_data;
          } catch (err: any) {
            setSyntheticError(prev => ({ ...prev, [id]: 'Failed to generate synthetic data' }));
            syntheticDataMap[id] = '';
          }
          setSyntheticLoading(prev => ({ ...prev, [id]: false }));
        }
      }
      // 3. Show review modal
      setReviewSyntheticDataMap(syntheticDataMap);
      setReviewRequirements(items
        .map((item, idx) => ({
          id: sourceType === 'jira' ? item.id : `file-${idx}`,
          label: item.summary || item.title || item,
        }))
        .filter(req => syntheticDataSelections[req.id])
      );
      setReviewModalOpen(true);
      setGenerating(false);
      return; // Wait for user to confirm
    }
    // --- Swagger/OpenAPI logic for REST API ---
    let swaggerContent: string | undefined = undefined;
    let swaggerUrlToSend: string | undefined = undefined;
    if (applicationType === 'REST API') {
      if (swaggerFile) {
        try {
          swaggerContent = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (event) => {
              resolve(event.target?.result as string || '');
            };
            reader.onerror = reject;
            reader.readAsText(swaggerFile);
          });
        } catch (err) {
          toast.error('Failed to read Swagger/OpenAPI file.');
        }
      } else if (swaggerUrl) {
        swaggerUrlToSend = swaggerUrl;
      }
    }
    // --- Wireframe logic for UI applications ---
    let wireframeContent: string | undefined = undefined;
    let wireframeUrlToSend: string | undefined = undefined;
    if (applicationType === 'Web/Browser' || applicationType === 'Mobile App') {
      if (wireframeFile) {
        try {
          wireframeContent = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (event) => {
              // Use base64 for images, otherwise text
              if (wireframeFile.type.startsWith('image/')) {
                const base64 = (event.target?.result as string) || '';
                resolve(base64);
              } else {
                resolve(event.target?.result as string || '');
              }
            };
            reader.onerror = reject;
            if (wireframeFile.type.startsWith('image/')) {
              reader.readAsDataURL(wireframeFile);
            } else {
              reader.readAsText(wireframeFile);
            }
          });
        } catch (err) {
          toast.error('Failed to read wireframe file.');
        }
      } else if (wireframeUrl) {
        wireframeUrlToSend = wireframeUrl;
      }
    }
    // Proceed with test case generation for non-synthetic-data items
    const results: string[] = [];
    const prompts: string[] = [];
    for (let i = 0; i < items.length; ++i) {
      const item = items[i];
      const id = sourceType === 'jira' ? item.id : `file-${i}`;
      let storyTestData = testData;
      if (syntheticDataSelections[id]) {
        // Use reviewed/edited synthetic data if provided
        if (reviewSyntheticDataMap && reviewSyntheticDataMap[id] !== undefined) {
          storyTestData = reviewSyntheticDataMap[id];
        }
      }
      setTestCaseLoading(prev => ({ ...prev, [id]: true }));
      setTestCaseError(prev => ({ ...prev, [id]: '' }));
      let parsedTestData = null;
      if (storyTestData) {
        try {
          parsedTestData = JSON.parse(storyTestData);
        } catch (err) {
          parsedTestData = storyTestData;
        }
      }
      const prompt = `Application Type: ${applicationType}
Generate comprehensive test cases for the following ${sourceType === 'jira' ? 'Jira story' : 'requirement'}, covering all combinations including positive, negative, and boundary conditions.\n\nSummary: ${item.summary || item.title || item}\nDescription: ${item.description || ''}\nAcceptance Criteria: ${item.acceptanceCriteria || ''}\n\nTest Data: ${parsedTestData ? (typeof parsedTestData === 'string' ? parsedTestData : JSON.stringify(parsedTestData, null, 2)) : 'None'}\n\n${userPrompt ? `Additional Instructions: ${userPrompt}\n` : ''}Format the output as a JSON array with fields: title, steps, expected_result, story_key, and include a field 'type' with values such as 'positive', 'negative', or 'boundary'.`;
      prompts.push(prompt);
      try {
        let body: any = { prompt };
        if (applicationType === 'REST API') {
          if (swaggerContent) body.swagger = swaggerContent;
          if (swaggerUrlToSend) body.swagger_url = swaggerUrlToSend;
        }
        if (applicationType === 'Web/Browser' || applicationType === 'Mobile App') {
          if (wireframeContent) body.wireframe = wireframeContent;
          if (wireframeUrlToSend) body.wireframe_url = wireframeUrlToSend;
        }
        const res = await fetch('/api/generate_testmo_cases', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        const data = await res.json();
        results.push(data.test_cases);
      } catch (err) {
        setTestCaseError(prev => ({ ...prev, [id]: 'Error generating test cases' }));
        results.push('Error generating test cases');
        toast.error('Error generating test cases');
      }
      setTestCaseLoading(prev => ({ ...prev, [id]: false }));
    }
    setAiPrompts(prompts);
    setTestmoCases(results);
    setGenerating(false);
    if (results.length && !results.some(r => r.startsWith('Error'))) {
      toast.success('Test cases generated successfully!');
      // Save CSV to backend and store reference
      try {
        const csvRows = [
          'title,steps,expected_result,story_key'
        ];
        let exported = false;
        results.forEach((tc, idx) => {
          let raw = typeof tc === 'string' ? tc : JSON.stringify(tc);
          let cleaned = String(raw).trim();
          if (cleaned.startsWith('```json')) {
            cleaned = cleaned.replace(/^```json[\r\n]+/, '');
          }
          if (cleaned.startsWith('```')) {
            cleaned = cleaned.replace(/^```[\r\n]+/, '');
          }
          if (cleaned.endsWith('```')) {
            cleaned = cleaned.replace(/```$/, '');
          }
          let arr = [];
          try {
            const parsed = JSON.parse(cleaned);
            if (Array.isArray(parsed)) {
              arr = parsed;
            } else if (typeof parsed === 'object') {
              arr = [parsed];
            }
          } catch (e) {
            csvRows.push('"' + cleaned.replace(/"/g, '""') + '"');
            exported = true;
          }
          // Inject Jira story ID for each test case
          const jiraId = Array.isArray(selectedDetails) && selectedDetails[idx] ? selectedDetails[idx].id : '';
          arr.forEach((row) => {
            row.story_key = jiraId;
            const safe = (val: any) => typeof val === 'string' ? val : JSON.stringify(val ?? '');
            csvRows.push([
              '"' + safe(row.Title || row.title || '') .replace(/"/g, '""') + '"',
              '"' + safe(row.Steps || row.steps || '') .replace(/"/g, '""') + '"',
              '"' + safe(row.Expected || row.expected_result || '') .replace(/"/g, '""') + '"',
              '"' + safe(row.Priority || '') .replace(/"/g, '""') + '"',
              '"Manual"',
              '"' + safe(row.story_key || '') .replace(/"/g, '""') + '"',
            ].join(','));
            exported = true;
          });
        });
        if (!exported) {
          csvRows.push('"No valid test cases found"');
        }
        const csvContent = csvRows.join('\n');
        // Save CSV to backend
        const res = await fetch('/api/save_csv', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ csv: csvContent, filename: "testmo_test_cases.csv" })
        });
        if (res.ok) {
          const data = await res.json();
          setTestmoCsvFile(data.file || null);
        } else {
          setTestmoCsvFile(null);
        }
      } catch (err) {
        setTestmoCsvFile(null);
      }
    }
  };

  // Debug CSV export with detailed logging
  const handleExportCSV = () => {
    try {
      if (!testmoCases.length) {
        toast.error('No test cases to export.');
        return;
      }
      const csvRows = [
        'Title,Steps,Expected,Priority,Type,Folder'
      ];
      let exported = false;
      testmoCases.forEach((tc, idx) => {
        let raw = typeof tc === 'string' ? tc : JSON.stringify(tc);
        console.log(`Raw test case [${idx}]:`, raw);
        let cleaned = String(raw).trim();
        // Remove markdown code block if present
        if (cleaned.startsWith('```json')) {
          cleaned = cleaned.replace(/^```json[\r\n]+/, '');
        }
        if (cleaned.startsWith('```')) {
          cleaned = cleaned.replace(/^```[\r\n]+/, '');
        }
        if (cleaned.endsWith('```')) {
          cleaned = cleaned.replace(/```$/, '');
        }
        console.log(`Cleaned test case [${idx}]:`, cleaned);
        let arr = [];
        try {
          const parsed = JSON.parse(cleaned);
          console.log(`Parsed test case [${idx}]:`, parsed);
          if (Array.isArray(parsed)) {
            arr = parsed;
          } else if (typeof parsed === 'object') {
            arr = [parsed];
          }
        } catch (e) {
          console.warn(`Failed to parse test case [${idx}]:`, e);
          // If not JSON, export as raw text row
          csvRows.push('"' + cleaned.replace(/"/g, '""') + '"');
          exported = true;
          // do not return, continue
        }
        // Inject Jira story ID for each test case
        const jiraId = Array.isArray(selectedDetails) && selectedDetails[idx] ? selectedDetails[idx].id : '';
        arr.forEach((row: any) => {
          row.story_key = jiraId;
          const safe = (val: any) => typeof val === 'string' ? val : JSON.stringify(val ?? '');
          csvRows.push([
            '"' + safe(row.Title || row.title || '') .replace(/"/g, '""') + '"',
            '"' + safe(row.Steps || row.steps || '') .replace(/"/g, '""') + '"',
            '"' + safe(row.Expected || row.expected_result || '') .replace(/"/g, '""') + '"',
            '"' + safe(row.Priority || '') .replace(/"/g, '""') + '"',
            '"Manual"',
            '"' + safe(row.story_key || '') .replace(/"/g, '""') + '"',
          ].join(','));
          exported = true;
        });
      });
      // Fallback: if nothing exported, add a dummy row
      if (!exported) {
        csvRows.push('"No valid test cases found"');
      }
      const csvContent = csvRows.join('\n');
      console.log('CSV content to download:', csvContent);
      const blob = new Blob([csvContent], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'testmo_test_cases.csv';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success('Test cases exported as CSV!');
    } catch (err) {
      console.error('CSV export error:', err);
      toast.error('CSV export failed: ' + (err instanceof Error ? err.message : String(err)));
    }
  };

  // Copy test cases to clipboard
  const handleCopyToClipboard = () => {
    if (!testmoCases.length) return;
    navigator.clipboard.writeText(testmoCases.join('\n\n'));
    toast.success('Test cases copied to clipboard!');
  };




  // Type alias for review synthetic data map
  type ReviewSyntheticDataMap = { [id: string]: string };

  // Helper to proceed with test case generation after review modal
  const handleProceedGenerateTestCases = async (reviewSyntheticData: ReviewSyntheticDataMap) => {
    setGenerating(true);
    setTestmoCases([]);
    setAiPrompts([]);
    setTestCaseLoading({});
    setTestCaseError({});
    const items = sourceType === 'jira' ? selectedDetails : parsedRequirements;
    const results: string[] = [];
    const prompts: string[] = [];
    for (let i = 0; i < items.length; ++i) {
      const item = items[i];
      const id = sourceType === 'jira' ? item.id : `file-${i}`;
      let storyTestData = testData;
      if (syntheticDataSelections[id]) {
        if (reviewSyntheticData && reviewSyntheticData[id] !== undefined) {
          storyTestData = reviewSyntheticData[id];
        }
      }
      setTestCaseLoading(prev => ({ ...prev, [id]: true }));
      setTestCaseError(prev => ({ ...prev, [id]: '' }));
      let parsedTestData = null;
      if (storyTestData) {
        try {
          parsedTestData = JSON.parse(storyTestData);
        } catch (err) {
          parsedTestData = storyTestData;
        }
      }
      const prompt = `Application Type: ${applicationType}\nGenerate comprehensive test cases for the following ${sourceType === 'jira' ? 'Jira story' : 'requirement'}, covering all combinations including positive, negative, and boundary conditions.\n\nSummary: ${item.summary || item.title || item}\nDescription: ${item.description || ''}\nAcceptance Criteria: ${item.acceptanceCriteria || ''}\n\nTest Data: ${parsedTestData ? (typeof parsedTestData === 'string' ? parsedTestData : JSON.stringify(parsedTestData, null, 2)) : 'None'}\n\n${userPrompt ? `Additional Instructions: ${userPrompt}\n` : ''}Format the output as a JSON array with fields: title, steps, expected_result, story_key, and include a field 'type' with values such as 'positive', 'negative', or 'boundary'.`;
      prompts.push(prompt);
      try {
        const res = await fetch('/api/generate_testmo_cases', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt }),
        });
        const data = await res.json();
        results.push(data.test_cases);
      } catch (err) {
        setTestCaseError(prev => ({ ...prev, [id]: 'Error generating test cases' }));
        results.push('Error generating test cases');
        toast.error('Error generating test cases');
      }
      setTestCaseLoading(prev => ({ ...prev, [id]: false }));
    }
    setAiPrompts(prompts);
    setTestmoCases(results);
    setGenerating(false);
    if (results.length && !results.some(r => r.startsWith('Error'))) {
      toast.success('Test cases generated successfully!');
    }
  };

  return (
    <div style={{ display: 'flex', minHeight: '100vh', flexDirection: 'column' }}>
      {/* Synthetic Data Review Modal (must be outside main layout to avoid JSX issues) */}
      <SyntheticDataReviewModal
        open={reviewModalOpen}
        syntheticDataMap={reviewSyntheticDataMap}
        requirements={reviewRequirements}
        onChange={(id: string, value: string) => setReviewSyntheticDataMap(prev => ({ ...prev, [id]: value }))}
        onClose={() => setReviewModalOpen(false)}
        onConfirm={async () => {
          setReviewModalOpen(false);
          setReviewLoading(true);
          await handleProceedGenerateTestCases(reviewSyntheticDataMap);
          setReviewLoading(false);
        }}
        loading={reviewLoading}
      />
      <div style={{ display: 'flex', flex: 1 }}>
        <div style={{ width: 280, borderRight: '1px solid #eee', padding: 16, position: 'relative' }}>
          <div style={{ marginBottom: 24, marginTop: '1in', display: 'flex', flexDirection: 'column', gap: 8 }}>
            <label htmlFor="sourceType" style={{ fontWeight: 600, color: '#003366', fontSize: 15, marginBottom: 2 }}>
              Requirement Source <span style={{ color: 'red' }}>*</span>
            </label>
            <select id="sourceType" value={sourceType} onChange={e => setSourceType(e.target.value as 'jira' | 'file')} style={{ padding: 7, borderRadius: 5, border: '1px solid #b3c6e0', fontSize: 15, color: '#003366', background: '#f8fafc', fontWeight: 500 }} required>
              <option value="jira">Jira</option>
              <option value="file">File Upload</option>
            </select>
          </div>
          {sourceType === 'jira' && (
            <>
              {/* Jira Projects Dropdown */}
              <div style={{ marginBottom: 16 }}>
                <label htmlFor="jiraProjectSelect" style={{ fontWeight: 600, color: '#003366', fontSize: 15, marginBottom: 2, display: 'block' }}>
                  Jira Project <span style={{ color: 'red' }}>*</span>
                </label>
                <select
                  id="jiraProjectSelect"
                  value={selectedProject}
                  onChange={e => setSelectedProject(e.target.value)}
                  style={{ padding: 7, borderRadius: 5, border: '1px solid #b3c6e0', fontSize: 15, color: '#003366', background: '#f8fafc', fontWeight: 500, width: '100%' }}
                  required
                  disabled={jiraProjects.length === 0}
                >
                  {jiraProjects.length === 0 && <option value="">No projects found</option>}
                  {jiraProjects.map((proj: any) => (
                    <option key={proj.key} value={proj.key}>{proj.name || proj.key}</option>
                  ))}
                </select>
              </div>
              {/* Stories List and Synthetic Data Controls */}
              <Sidebar
                stories={stories}
                selectedStoryIds={selectedStoryIds}
                onSelectStory={handleSelectStory}
                onLoadStories={() => loadStories(selectedProject)}
                onGenerateTestCases={handleGenerateTestCases}
                loading={loading}
                onGenerateSyntheticData={handleOpenSyntheticModal}
                syntheticDataSelections={syntheticDataSelections}
                setSyntheticDataSelections={setSyntheticDataSelections}
                syntheticLoading={syntheticLoading}
                syntheticError={syntheticError}
                syntheticInstructionsMap={syntheticInstructionsMap}
                setSyntheticInstructionsMap={setSyntheticInstructionsMap}
              />
            </>
          )}
          {sourceType === 'file' && (
            <div>
              <h3 style={{ fontWeight: 600, color: '#003366', fontSize: 16, marginBottom: 8 }}>Import Requirements</h3>
              <input
                type="file"
                accept=".xlsx,.csv,.pdf,.docx,.txt"
                onChange={e => setUploadedFile(e.target.files?.[0] || null)}
                style={{ marginBottom: 12 }}
              />
              {uploadedFile && <div style={{ fontSize: 14, color: '#003366' }}>Selected: {uploadedFile.name}</div>}
              <div style={{ fontSize: 12, color: '#888', marginTop: 8, marginBottom: 4 }}>
                Supported formats: <b>Excel (.xlsx, .csv), PDF, Word (.docx), Text (.txt)</b>
              </div>
              <button
                style={{ marginTop: 12, background: '#003366', color: '#fff', border: 'none', borderRadius: 4, padding: '8px 16px', fontWeight: 500, cursor: uploadedFile ? 'pointer' : 'not-allowed' }}
                disabled={!uploadedFile}
                onClick={async () => {
                  if (!uploadedFile) return;
                  setLoading(true);
                  try {
                    const formData = new FormData();
                    formData.append('file', uploadedFile);
                    const res = await fetch('/api/upload_requirements', {
                      method: 'POST',
                      body: formData,
                    });
                    if (!res.ok) throw new Error('Upload failed');
                    const data = await res.json();
                    if (Array.isArray(data.requirements)) {
                      setStories([]); // Clear Jira stories
                      setSelectedStoryIds([]);
                      setSelectedDetails([]);
                      setTestmoCases([]);
                      setAiPrompts([]);
                      setTestData('');
                      setTestDataError('');
                      // Display parsed requirements in sidebar
                      setParsedRequirements(data.requirements);
                    } else {
                      throw new Error('No requirements found in file');
                    }
                  } catch (err: any) {
                    toast.error(err.message || 'Unknown error during upload');
                    setParsedRequirements([]);
                  } finally {
                    setLoading(false);
                  }
                }}
              >
                {loading ? 'Uploading...' : 'Upload & Parse'}
              </button>
              <div style={{ marginTop: 16 }}>
                {loading && <div style={{ color: '#003366' }}>Parsing requirements…</div>}
                {parsedRequirements && parsedRequirements.length > 0 ? (
                  <div>
                    <h4>Parsed Requirements</h4>
                    <ul style={{ paddingLeft: 16 }}>
                      {parsedRequirements.map((req, idx) => {
                        const id = `file-${idx}`;
                        return (
                          <li key={idx} style={{ marginBottom: 8, fontSize: 14, color: '#003366' }}>
                            <div style={{ display: 'flex', alignItems: 'center' }}>
                              {req.title || req.summary || req}
                              <label style={{ marginLeft: 8, fontSize: 12, color: '#003366', display: 'flex', alignItems: 'center', gap: 2 }}>
                                <input
                                  type="checkbox"
                                  checked={!!syntheticDataSelections[id]}
                                  onChange={e => {
                                    setSyntheticDataSelections(prev => ({ ...prev, [id]: !prev[id] }));
                                  }}
                                  style={{ marginRight: 4 }}
                                />
                                Synthetic Data
                              </label>
                            </div>
                            {!!syntheticDataSelections[id] && (
                              <div style={{ width: '100%', marginTop: 8 }}>
                                <div style={{ position: 'relative' }}>
                                  <textarea
                                    id={`ai-instructions-${id}`}
                                    rows={3}
                                    style={{ width: '100%', fontSize: 13, borderRadius: 4, border: '1px solid #b3c6e0', padding: 6, resize: 'vertical', fontFamily: 'inherit', background: '#f8fafc', minHeight: 38, transition: 'border 0.2s' }}
                                    placeholder="Additional AI Instructions (optional)"
                                    value={syntheticInstructionsMap[id] || ''}
                                    onChange={e => setSyntheticInstructionsMap(prev => ({ ...prev, [id]: e.target.value }))}
                                    aria-label={`AI instructions for requirement ${req.title || req.summary || idx}`}
                                  />
                                  <button
                                    type="button"
                                    onClick={() => setSyntheticInstructionsMap(prev => ({ ...prev, [id]: '' }))}
                                    style={{ position: 'absolute', top: 8, right: 8, background: '#e0e7ef', border: 'none', borderRadius: 3, padding: '2px 8px', fontSize: 12, color: '#003366', cursor: 'pointer', zIndex: 1 }}
                                    aria-label={`Clear AI instructions for requirement ${req.title || req.summary || idx}`}
                                  >
                                    Clear
                                  </button>
                                </div>
                              </div>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                    <button
                      style={{ marginTop: 12, background: '#007b5f', color: '#fff', border: 'none', borderRadius: 4, padding: '8px 16px', fontWeight: 500, cursor: 'pointer' }}
                      onClick={async () => {
                        setGenerating(true);
                        setTestmoCases([]);
                        setAiPrompts([]);
                        const prompts = parsedRequirements.map((req) => {
                          return `Application Type: ${applicationType}\nGenerate comprehensive test cases for the following requirement.\n\nTitle: ${req.title}\nSummary: ${req.summary}\n\n${userPrompt ? `Additional Instructions: ${userPrompt}\\n` : ''}Format the output as a JSON array with fields: title, steps, expected_result, and include a field 'type' with values such as 'positive', 'negative', or 'boundary'.`;
                        });
                        setAiPrompts(prompts);
                        const results: string[] = [];
                        for (const prompt of prompts) {
                          try {
                            const res = await fetch('/api/generate_testmo_cases', {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({ prompt }),
                            });
                            const data = await res.json();
                            results.push(data.test_cases);
                          } catch (err) {
                            results.push('Error generating test cases');
                            toast.error('Error generating test cases');
                          }
                        }
                        setTestmoCases(results);
                        setGenerating(false);
                        if (results.length && !results.some(r => r.startsWith('Error'))) {
                          toast.success('Test cases generated successfully!');
                        }
                      }}
                      disabled={generating || parsedRequirements.length === 0}
                    >
                      {generating ? 'Generating...' : 'Generate Test Cases'}
                    </button>
                  </div>
                ) : (
                  <div style={{ color: '#888' }}>No requirements parsed yet.</div>
                )}
              </div>
            </div>
          )}
        </div>
        <main style={{ flex: 1, padding: 32 }}>
          <ToastContainer position="top-right" autoClose={3000} hideProgressBar newestOnTop closeOnClick pauseOnFocusLoss draggable pauseOnHover />
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
            <div style={{ display: 'flex', alignItems: 'center' }}>
              <img src={logo} alt="Concentrix Logo" style={{ height: 48, marginRight: 16 }} />
              <h1 style={{ margin: 0, fontSize: 32, color: '#003366', letterSpacing: 1 }}>Concentrix TestOps Copilot</h1>
            </div>
            <div style={{ fontSize: 16, color: '#fff', background: '#003366', borderRadius: 8, padding: '6px 18px', fontWeight: 600, boxShadow: '0 1px 4px #00336622' }}>
              Powered By AI
            </div>
          </div>

          <div style={{ margin: '24px 0', padding: 16, border: '1px solid #eee', borderRadius: 8, maxWidth: 600 }}>
            <h2 style={{ fontWeight: 600, color: '#003366', fontSize: 20, marginBottom: 12 }}>Test Case Context</h2>
            <div style={{ marginBottom: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <label htmlFor="appType" style={{ fontWeight: 600, color: '#003366', fontSize: 15, marginBottom: 2 }}>
                Application Type <span style={{ color: 'red' }}>*</span>
              </label>
              <select id="appType" value={applicationType} onChange={handleApplicationTypeChange} style={{ padding: 7, borderRadius: 5, border: '1px solid #b3c6e0', fontSize: 15, color: '#003366', background: '#f8fafc', fontWeight: 500 }} required>
                <option value="Web/Browser">Web/Browser</option>
                <option value="REST API">REST API</option>
                <option value="Mobile App">Mobile App</option>
                <option value="Data Pipeline / Data Analytic / ETL">Data Pipeline / Data Analytic / ETL</option>
                <option value="Other">Other</option>
              </select>
            </div>
            {/* Optional Swagger/OpenAPI section for REST API */}
            {applicationType === 'REST API' && (
              <div style={{ marginBottom: 20, background: '#f8fafc', border: '1px solid #b3c6e0', borderRadius: 6, padding: 14 }}>
                <h4 style={{ margin: 0, color: '#003366', fontWeight: 600, fontSize: 16 }}>Optional: Provide Swagger/OpenAPI Spec</h4>
                <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <label style={{ fontSize: 14, color: '#003366', fontWeight: 500 }}>
                    Upload Swagger/OpenAPI file (.json, .yaml):
                    <input type="file" accept=".json,.yaml,.yml" onChange={handleSwaggerFile} style={{ marginLeft: 8 }} />
                  </label>
                  {swaggerFileName && (
                    <div style={{ fontSize: 13, color: '#003366' }}>Selected file: {swaggerFileName}</div>
                  )}
                  <label style={{ fontSize: 14, color: '#003366', fontWeight: 500 }}>
                    Or enter Swagger/OpenAPI URL:
                    <input
                      type="text"
                      value={swaggerUrl}
                      onChange={e => {
                        setSwaggerUrl(e.target.value);
                        if (e.target.value) setSwaggerFile(null);
                        setSwaggerFileName('');
                      }}
                      placeholder="https://api.example.com/openapi.json"
                      style={{ width: '100%', marginTop: 4, borderRadius: 4, border: '1px solid #b3c6e0', padding: 6, fontSize: 14 }}
                    />
                  </label>
                  <div style={{ fontSize: 12, color: '#888', marginTop: 2 }}>
                    Providing a Swagger/OpenAPI spec is optional, but will improve test case generation for REST APIs.
                  </div>
                </div>
              </div>
            )}
            {/* Optional Wireframe section for UI applications */}
            {(applicationType === 'Web/Browser' || applicationType === 'Mobile App') && (
              <div style={{ marginBottom: 20, background: '#f8fafc', border: '1px solid #b3c6e0', borderRadius: 6, padding: 14 }}>
                <h4 style={{ margin: 0, color: '#003366', fontWeight: 600, fontSize: 16 }}>Optional: Provide Wireframe</h4>
                <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <label style={{ fontSize: 14, color: '#003366', fontWeight: 500 }}>
                    Upload Wireframe (image, PDF, etc):
                    <input type="file" accept="image/*,.pdf" onChange={handleWireframeFile} style={{ marginLeft: 8 }} />
                  </label>
                  {wireframeFileName && (
                    <div style={{ fontSize: 13, color: '#003366' }}>Selected file: {wireframeFileName}</div>
                  )}
                  <label style={{ fontSize: 14, color: '#003366', fontWeight: 500 }}>
                    Or enter Wireframe URL:
                    <input
                      type="text"
                      value={wireframeUrl}
                      onChange={e => {
                        setWireframeUrl(e.target.value);
                        if (e.target.value) setWireframeFile(null);
                        setWireframeFileName('');
                      }}
                      placeholder="https://www.figma.com/file/xyz..."
                      style={{ width: '100%', marginTop: 4, borderRadius: 4, border: '1px solid #b3c6e0', padding: 6, fontSize: 14 }}
                    />
                  </label>
                  <div style={{ fontSize: 12, color: '#888', marginTop: 2 }}>
                    Providing a wireframe is optional, but will improve test case generation for UI applications.
                  </div>
                </div>
              </div>
            )}
            <div style={{ marginBottom: 16, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <label htmlFor="userPrompt" style={{ fontWeight: 600, color: '#003366', fontSize: 15, marginBottom: 2 }}>Additional AI Instructions <span style={{ fontWeight: 400, color: '#888', fontSize: 14 }}>(optional)</span></label>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <textarea
                  id="userPrompt"
                  value={userPrompt}
                  onChange={e => setUserPrompt(e.target.value)}
                  placeholder="Add any extra instructions or context for the AI (optional)"
                  rows={3}
                  style={{ width: '100%', minHeight: 38, maxHeight: 80, fontFamily: 'monospace', borderRadius: 5, border: '1px solid #b3c6e0', padding: 7, fontSize: 15, color: '#003366', background: '#f8fafc', resize: 'vertical' }}
                />
                <button
                  type="button"
                  onClick={() => setUserPrompt('')}
                  style={{ height: 38, background: '#e0e7ef', border: 'none', borderRadius: 4, padding: '0 12px', cursor: 'pointer', color: '#003366', fontWeight: 500 }}
                  title="Clear AI instructions"
                >
                  Clear
                </button>
              </div>
            </div>
            <h2 style={{ fontWeight: 600, color: '#003366', fontSize: 18, marginBottom: 8 }}>Test Data <span style={{ fontWeight: 400, color: '#888', fontSize: 15 }}>(optional)</span></h2>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
              <textarea
                value={testData}
                onChange={handleTestDataChange}
                placeholder="Paste test data in JSON format here..."
                rows={3}
                style={{ width: '100%', minHeight: 38, maxHeight: 80, fontFamily: 'monospace', borderRadius: 5, border: '1px solid #b3c6e0', padding: 7, fontSize: 15, color: '#003366', background: '#f8fafc', resize: 'vertical', marginBottom: 8 }}
              />
              <button
                type="button"
                onClick={handleClearTestData}
                style={{ height: 38, background: '#fff', border: '1px solid #ccc', borderRadius: 4, padding: '0 12px', cursor: 'pointer', color: '#003366', fontWeight: 500 }}
                title="Clear test data input"
              >
                Clear
              </button>
            </div>
            <div style={{ marginBottom: 8 }}>
              <input type="file" accept=".json,.txt" onChange={handleTestDataFile} />
              <span style={{ color: 'red', marginLeft: 8 }}>{testDataError}</span>
            </div>
            <div style={{ fontSize: 12, color: '#888' }}>
              You can either paste JSON or upload a .json/.txt file. This test data will be included in the AI prompt.
            </div>
            {generating && (
              <div style={{
                position: 'fixed',
                top: 0,
                left: 0,
                width: '100vw',
                height: '100vh',
                background: 'rgba(255,255,255,0.5)',
                zIndex: 9999,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}>
                <div style={{
                  background: '#fff',
                  padding: 32,
                  borderRadius: 12,
                  boxShadow: '0 2px 16px rgba(0,0,0,0.15)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 16
                }}>
                  <span className="spinner" style={{
                    width: 40,
                    height: 40,
                    border: '5px solid #003366',
                    borderTop: '5px solid #e0e0e0',
                    borderRadius: '50%',
                    display: 'inline-block',
                    animation: 'spin 1s linear infinite',
                    marginBottom: 16
                  }} />
                  <div style={{ color: '#003366', fontWeight: 600, fontSize: 20 }}>Generating test cases with AI…</div>
                </div>
              </div>
            )}
          </div>

          {Array.isArray(selectedDetails) && selectedDetails.length > 0 && (
            <div>
              <h2>Selected Story Details</h2>
              {selectedDetails.map(story => (
                <div key={story.id} style={{ marginBottom: 24, padding: 16, border: '1px solid #eee', borderRadius: 8 }}>
                  <div><strong>{story.key}</strong></div>
                  <div><strong>Summary:</strong> {story.summary}</div>
                  <div><strong>Description:</strong> {story.description}</div>
                  <div><strong>Acceptance Criteria:</strong> {story.acceptanceCriteria}</div>
                </div>
              ))}
            </div>
          )}

          {aiPrompts.length > 0 && (
            <div style={{ marginTop: 32 }}>
              <h2>AI Prompts for Selected Stories</h2>
              {aiPrompts.map((prompt, idx) => (
                <pre key={idx} style={{ background: '#f4f4f4', padding: 12, borderRadius: 6, marginBottom: 16, whiteSpace: 'pre-wrap' }}>{prompt}</pre>
              ))}
            </div>
          )}

          {generating && <div style={{marginTop: 24, color: '#888'}}>Generating test cases with AI...</div>}
          {testmoCases.length > 0 && (
            <div style={{ marginTop: 32 }}>
              <h2>AI-Generated Testmo Test Cases
                <FaQuestionCircle title="Export as CSV or copy to clipboard for use in Testmo or other tools." style={{ marginLeft: 8, color: '#888', cursor: 'pointer' }} />
              </h2>
              <div style={{ marginBottom: 12 }}>
                <button onClick={handleExportCSV} title="Export as CSV" style={{ marginRight: 12, background: '#fff', border: '1px solid #b3c6e0', borderRadius: 4, padding: '6px 12px', cursor: testmoCases.length > 0 ? 'pointer' : 'not-allowed', color: '#003366', fontWeight: 500 }} disabled={testmoCases.length === 0}>
                  <FaFileCsv style={{ marginRight: 6, verticalAlign: 'middle' }} /> Export as CSV
                </button>
                <button
                  onClick={async () => {
                    setTestmoModalOpen(true);
                  }}
                  title="Export CSV to Testmo"
                  style={{ marginRight: 12, background: '#e6f7ff', border: '1px solid #3399ff', borderRadius: 4, padding: '6px 12px', cursor: testmoCases.length > 0 ? 'pointer' : 'not-allowed', color: '#003366', fontWeight: 500 }}
                  disabled={testmoCases.length === 0}
                >
                  <FaFileCsv style={{ marginRight: 6, verticalAlign: 'middle' }} /> Export CSV to Testmo
                </button>
      {/* Testmo Credentials Modal */}
      <TestmoCredentialsModal
        open={testmoModalOpen}
        onClose={() => {
          setTestmoModalOpen(false);
          setTestmoExportError(undefined);
        }}
        onSubmit={async ({ project, folder }) => {
          setTestmoExportLoading(true);
          setTestmoExportError(undefined);
          try {
            // Send test cases as JSON to backend for conversion and export
            const allCases: any[] = [];
            testmoCases.forEach((tc) => {
              let raw = typeof tc === 'string' ? tc : JSON.stringify(tc);
              let cleaned = String(raw).trim();
              if (cleaned.startsWith('```json')) {
                cleaned = cleaned.replace(/^```json[\r\n]+/, '');
              }
              if (cleaned.startsWith('```')) {
                cleaned = cleaned.replace(/^```[\r\n]+/, '');
              }
              if (cleaned.endsWith('```')) {
                cleaned = cleaned.replace(/```$/, '');
              }
              try {
                const parsed = JSON.parse(cleaned);
                if (Array.isArray(parsed)) {
                  allCases.push(...parsed);
                } else if (typeof parsed === 'object') {
                  allCases.push(parsed);
                }
              } catch (e) {
                // skip if not valid JSON
              }
            });
            if (!allCases.length) {
              setTestmoExportError('No valid test cases to export.');
              setTestmoExportLoading(false);
              return;
            }
            const res = await fetch('/api/export_to_testmo', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                project,
                folder,
                test_cases: allCases,
                filename: 'testmo_test_cases.csv'
              })
            });
            if (!res.ok) {
              let msg = 'Export failed.';
              try {
                const errData = await res.json();
                msg = errData.detail || errData.error || msg;
              } catch {}
              setTestmoExportError(msg);
              setTestmoExportLoading(false);
              return;
            }
            const data = await res.json();
            setTestmoExportLoading(false);
            setTestmoModalOpen(false);
            if (data.success) {
              toast.success('Testmo export completed!');
            } else {
              setTestmoExportError(data.detail || 'Export failed.');
            }
          } catch (err) {
            setTestmoExportError((err instanceof Error ? err.message : String(err)) || 'Unknown error');
            setTestmoExportLoading(false);
          }
        }}
        loading={testmoExportLoading}
        error={testmoExportError}
      />
                <button onClick={handleCopyToClipboard} title="Copy to Clipboard" style={{ background: '#fff', border: '1px solid #b3c6e0', borderRadius: 4, padding: '6px 12px', cursor: 'pointer', color: '#003366', fontWeight: 500 }}>
                  <FaRegCopy style={{ marginRight: 6, verticalAlign: 'middle' }} /> Copy to Clipboard
                </button>
              </div>
              {testmoCases.map((cases, idx) => (
                <pre key={idx} style={{ background: '#e8f5e9', padding: 12, borderRadius: 6, marginBottom: 16, whiteSpace: 'pre-wrap' }}>{cases}</pre>
              ))}
            </div>
          )}
        </main>
      </div>
      <footer style={{ width: '100%', textAlign: 'center', marginTop: 32, padding: 16, color: '#888', fontSize: 14, borderTop: '1px solid #eee', background: '#f8fafc' }}>
        © {new Date().getFullYear()} Concentrix. All rights reserved.
      </footer>
    </div>
  );
};

export default App;
