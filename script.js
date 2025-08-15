// ===== script.js (planner + dashboard bootstrap) =====
(function(){
  const STORAGE_KEY = 'mgcp_projects_v3';
  const TEAMS_KEY = 'mgcp_teams_v3';

  // Default teams
  let teams = [
    { id:'gypsum', name:'Gypsum Team', color:getCSS('--team-gypsum') || '#1abc9c' },
    { id:'paint', name:'Gypsum Paint Team', color:getCSS('--team-paint') || '#f39c12' },
    { id:'wiring', name:'Wiring Team', color:getCSS('--team-wiring') || '#9b59b6' },
    { id:'ac', name:'AC Team', color:getCSS('--team-ac') || '#3498db' },
    { id:'plumbing', name:'Plumbing Team', color:getCSS('--team-plumbing') || '#e67e22' },
    { id:'other', name:'Other', color:getCSS('--team-other') || '#7f8c8d' },
  ];
  let projects = [];

  function getCSS(varName){
    return getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
  }

  function loadAll(){
    try{
      const p = localStorage.getItem(STORAGE_KEY);
      projects = p ? JSON.parse(p) : [];
    }catch{ projects = []; }
    try{
      const t = localStorage.getItem(TEAMS_KEY);
      if(t){ const parsed = JSON.parse(t); if(Array.isArray(parsed)) teams = parsed; }
    }catch{}
  }
  function saveAll(){
    localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
    localStorage.setItem(TEAMS_KEY, JSON.stringify(teams));
  }

  // ===== Page Router =====
  document.addEventListener('DOMContentLoaded', ()=>{
    loadAll();
    const page = document.body.dataset.page;
    if(page==='planner') initPlanner();
    if(page==='dashboard') initDashboard();
  });

  // ===== Planner =====
  function initPlanner(){
    if(projects.length===0){
      // seed default
      projects.push({
        id: generateUUID(),
        name: 'Default Project',
        areas: [{
          id: generateUUID(),
          name: 'Area A',
          tasks: [{
            id: generateUUID(),
            team: 'gypsum',
            teamNameCustom: '',
            startDate: formatDateDMY(new Date()),
            endDate: formatDateDMY(new Date()),
            notes: '',
            completed: false
          }]
        }]
      });
      saveAll();
    }

    const projectSelect = document.getElementById('project-select');
    const btnNewProject = document.getElementById('btn-new-project');
    const btnDeleteProject = document.getElementById('btn-delete-project');
    const areasContainer = document.getElementById('areas-container');
    const btnAddArea = document.getElementById('btn-add-area');
    const btnDownload = document.getElementById('btn-download');
    const btnGanttView = document.getElementById('btn-gantt-view');
    const btnLegendView = document.getElementById('btn-legend-view');
    const legendContainer = document.getElementById('legend-container');
    const teamLegendList = document.getElementById('team-legend-list');
    const btnAddTeam = document.getElementById('btn-add-team');
    const ganttPlanner = document.getElementById('gantt-planner');

    let currentProjectId = projects[0].id;
    let saveDebounced = debounce(saveAll, 400);

    function renderProjectSelect(){
      projectSelect.innerHTML='';
      projects.forEach(p=>{
        const opt = document.createElement('option');
        opt.value = p.id; opt.textContent = p.name;
        if(p.id===currentProjectId) opt.selected = true;
        projectSelect.appendChild(opt);
      });
    }

    function renderAreas(){
      areasContainer.innerHTML='';
      const project = projects.find(p=>p.id===currentProjectId);
      if(!project) return;

      project.areas.forEach(area=>{
        const areaDiv = document.createElement('div');
        areaDiv.className='area card';
        areaDiv.dataset.areaId = area.id;

        // Check if all tasks in this area are completed
        const allTasksCompleted = area.tasks.length > 0 && area.tasks.every(task => task.completed);
        if (allTasksCompleted) {
            areaDiv.classList.add('completed-area');
        }

        const h = document.createElement('div');
        h.className='area-header';
        const name = document.createElement('input');
        name.className='area-name';
        name.value = area.name;
        name.placeholder='Area name';
        // Apply styling for completed area name input
        if (allTasksCompleted) {
            name.classList.add('completed-area-name');
        }
        name.addEventListener('input', ()=>{
            area.name = name.value;
            saveDebounced();
            renderPlannerGantt();
            // Re-check completion status on input change if needed (less common for name change)
            const updatedAllTasksCompleted = area.tasks.length > 0 && area.tasks.every(task => task.completed);
            if (updatedAllTasksCompleted && !areaDiv.classList.contains('completed-area')) {
                areaDiv.classList.add('completed-area');
                name.classList.add('completed-area-name');
            } else if (!updatedAllTasksCompleted && areaDiv.classList.contains('completed-area')) {
                areaDiv.classList.remove('completed-area');
                name.classList.remove('completed-area-name');
            }
        });

        const delBtn = document.createElement('button');
        delBtn.className='btn btn-danger';
        delBtn.textContent='Delete Area';
        delBtn.onclick = ()=>{
          // Using a custom modal instead of alert/confirm
          showCustomConfirm('Delete this area?').then(confirmed => {
            if(confirmed){
              project.areas = project.areas.filter(a=>a.id!==area.id);
              saveAll(); renderAreas(); renderPlannerGantt();
            }
          });
        };

        h.appendChild(name); h.appendChild(delBtn);
        areaDiv.appendChild(h);

        const table = document.createElement('table');
        table.className='task-list';
        table.innerHTML = `
          <thead><tr>
            <th>Team</th><th>Start Date</th><th>End Date</th><th>Notes</th><th>Completed</th><th>Delete</th>
          </tr></thead>
          <tbody></tbody>`;
        const tbody = table.querySelector('tbody');

        area.tasks.forEach(task=> tbody.appendChild(buildTaskRow(area, task)) );

        areaDiv.appendChild(table);

        const addTask = document.createElement('button');
        addTask.className='btn btn-secondary';
        addTask.textContent='Add New Task';
        addTask.onclick = ()=>{
          const t = {
            id: generateUUID(),
            team: 'gypsum',
            teamNameCustom: '',
            startDate: formatDateDMY(new Date()),
            endDate: formatDateDMY(new Date()),
            notes:'',
            completed:false
          };
          area.tasks.push(t); saveAll(); renderAreas(); renderPlannerGantt();
        };
        areaDiv.appendChild(addTask);

        areasContainer.appendChild(areaDiv);
      });
    }

    function buildTaskRow(area, task){
      const tr = document.createElement('tr');

      // Team select + custom
      const tdTeam = document.createElement('td');
      const sel = document.createElement('select');
      teams.forEach(tm=>{
        const o = document.createElement('option');
        o.value = tm.id; o.textContent = tm.name;
        if(task.team===tm.id) o.selected=true;
        sel.appendChild(o);
      });
      const custom = document.createElement('input');
      custom.type='text'; custom.placeholder='Enter custom team name'; custom.className='input';
      custom.style.display = (task.team==='other') ? 'block' : 'none';
      if(task.teamNameCustom) custom.value = task.teamNameCustom;

      sel.onchange = ()=>{
        task.team = sel.value;
        if(sel.value==='other'){ custom.style.display='block'; }
        else { custom.style.display='none'; task.teamNameCustom=''; }
        saveAll(); renderPlannerGantt();
      };
      custom.oninput = ()=>{ task.teamNameCustom = custom.value; saveDebounced(); renderPlannerGantt(); };

      tdTeam.appendChild(sel); tdTeam.appendChild(custom);
      tr.appendChild(tdTeam);

      // Dates
      const tdS = document.createElement('td');
      const iS = document.createElement('input'); iS.type='date'; iS.value = toISODate(task.startDate);
      iS.onchange = ()=>{ task.startDate = fromISODate(iS.value); saveDebounced(); renderPlannerGantt(); };
      tdS.appendChild(iS); tr.appendChild(tdS);

      const tdE = document.createElement('td');
      const iE = document.createElement('input'); iE.type='date'; iE.value = toISODate(task.endDate);
      iE.onchange = ()=>{ task.endDate = fromISODate(iE.value); saveDebounced(); renderPlannerGantt(); };
      tdE.appendChild(iE); tr.appendChild(tdE);

      // Notes
      const tdN = document.createElement('td');
      const iN = document.createElement('input'); iN.type='text'; iN.value = task.notes || ''; iN.placeholder='Optional notes';
      iN.oninput = ()=>{ task.notes = iN.value; saveDebounced(); };
      tdN.appendChild(iN); tr.appendChild(tdN);

      // Completed
      const tdC = document.createElement('td');
      const chk = document.createElement('input'); chk.type='checkbox'; chk.checked = !!task.completed;
      chk.onchange = ()=>{
          task.completed = chk.checked;
          saveDebounced();
          // Re-render areas to update completion styling
          renderAreas();
          renderPlannerGantt(); // Gantt may not need update for completion, but good to be safe
      };
      tdC.appendChild(chk); tr.appendChild(tdC);

      // Delete
      const tdD = document.createElement('td');
      const del = document.createElement('button'); del.className='btn btn-danger delete-task'; del.textContent='Delete';
      del.onclick = ()=>{
        // Using a custom modal instead of alert/confirm
        showCustomConfirm('Delete this task?').then(confirmed => {
            if(confirmed){
                area.tasks = area.tasks.filter(t=>t.id!==task.id);
                saveAll(); renderAreas(); renderPlannerGantt();
            }
        });
      };
      tdD.appendChild(del); tr.appendChild(tdD);

      return tr;
    }

    function renderLegend(){
      teamLegendList.innerHTML='';
      teams.forEach(tm=>{
        const li = document.createElement('li');
        const color = document.createElement('input'); color.type='color'; color.value = tm.color;
        color.oninput = ()=>{ tm.color = color.value; saveAll(); renderPlannerGantt(); };
        const name = document.createElement('input'); name.type='text'; name.value = tm.name;
        name.oninput = ()=>{ tm.name = name.value; saveDebounced(); };
        const del = document.createElement('button'); del.className='btn btn-danger'; del.textContent='Delete';
        del.disabled = (tm.id==='gypsum' || tm.id==='paint' || tm.id==='other');
        del.title = del.disabled ? 'Default team cannot be deleted' : 'Delete team';
        del.onclick = ()=>{
          // Using a custom modal instead of alert/confirm
          showCustomConfirm('Delete this team? Tasks using it will switch to Other.').then(confirmed => {
            if(confirmed){
              teams = teams.filter(t=>t.id!==tm.id);
              projects.forEach(p=>p.areas.forEach(a=>a.tasks.forEach(t=>{ if(t.team===tm.id) t.team='other'; })));
              saveAll(); renderLegend(); renderAreas(); renderPlannerGantt();
            }
          });
        };
        li.appendChild(color); li.appendChild(name); li.appendChild(del);
        teamLegendList.appendChild(li);
      });
    }

    function renderPlannerGantt(){
      // Build combined-by-team gantt for current project
      ganttPlanner.innerHTML = '<h2>Project Timeline (by Team)</h2>';
      const project = projects.find(p=>p.id===currentProjectId);
      if(!project) return;

      const allTasks = [];
      project.areas.forEach(a=> a.tasks.forEach(t=> allTasks.push({...t, areaName:a.name})) );
      if(allTasks.length===0){ ganttPlanner.appendChild(document.createTextNode('No tasks yet.')); return; }

      // Determine time window: earliest start to latest end
      const starts = allTasks.map(t=>parseDateDMY(t.startDate)).filter(Boolean);
      const ends = allTasks.map(t=>parseDateDMY(t.endDate)).filter(Boolean);
      const minDate = new Date(Math.min(...starts));
      const maxDate = new Date(Math.max(...ends));
      // Ensure minDate and maxDate are valid, set a default range if not
      if (isNaN(minDate.getTime()) || isNaN(maxDate.getTime())) {
          ganttPlanner.appendChild(document.createTextNode('Invalid task dates.'));
          return;
      }

      const totalDays = diffDays(minDate, maxDate) + 1;

      // Gantt container
      const gantt = document.createElement('div'); gantt.className='gantt';

      // Month Header
      const monthHeader = document.createElement('div'); monthHeader.className='gantt-month-header';
      // Add empty cell for label column
      const monthLabelCell = document.createElement('div');
      monthLabelCell.className = 'gantt-label month-cell'; // Reuse gantt-label for width consistency
      monthHeader.appendChild(monthLabelCell);

      let tempDate = new Date(minDate.getFullYear(), minDate.getMonth(), 1);
      let daysRendered = 0;

      while (daysRendered < totalDays) {
          const startOfCurrentMonth = new Date(tempDate.getFullYear(), tempDate.getMonth(), 1);
          const startOfNextMonth = new Date(tempDate.getFullYear(), tempDate.getMonth() + 1, 1);

          // Calculate days from the maximum of (start of current month, minDate) to the minimum of (maxDate, end of current month)
          const effectiveMonthStart = new Date(Math.max(startOfCurrentMonth.getTime(), minDate.getTime()));
          const effectiveMonthEnd = new Date(Math.min(maxDate.getTime(), startOfNextMonth.getTime() - 1)); // -1 to get last day of month

          let daysInCurrentMonthSegment = 0;
          if (effectiveMonthStart <= effectiveMonthEnd) {
              daysInCurrentMonthSegment = diffDays(effectiveMonthStart, effectiveMonthEnd) + 1;
          }

          if (daysInCurrentMonthSegment > 0) {
              const monthCell = document.createElement('div');
              monthCell.className = 'month-cell';
              monthCell.textContent = tempDate.toLocaleString('default', { month: 'short', year: 'numeric' });
              monthCell.style.width = `calc(${daysInCurrentMonthSegment} * var(--day-width))`;
              monthHeader.appendChild(monthCell);
              daysRendered += daysInCurrentMonthSegment;
          }
          tempDate = startOfNextMonth;
      }
      gantt.appendChild(monthHeader);

      // Daily Header
      const header = document.createElement('div'); header.className='gantt-header';
      const label = document.createElement('div'); label.className='gantt-label'; label.textContent='Team';
      header.appendChild(label);
      for(let i=0;i<totalDays;i++){
        const d = new Date(minDate); d.setDate(d.getDate()+i);
        const cell = document.createElement('div'); cell.className='gcell'; cell.textContent = d.getDate();
        cell.title = d.toDateString();
        header.appendChild(cell);
      }
      gantt.appendChild(header);

      // Group by team id/custom (normalized)
      const byTeam = new Map();
      allTasks.forEach(t=>{
        const key = (t.team==='other' && t.teamNameCustom) ? 'other:' + t.teamNameCustom.toLowerCase() : t.team;
        if(!byTeam.has(key)) byTeam.set(key, []);
        byTeam.get(key).push(t);
      });

      // render rows
      byTeam.forEach((tasks, key)=>{
        // Sort tasks by start date to ensure consistent stacking order
        tasks.sort((a, b) => parseDateDMY(a.startDate) - parseDateDMY(b.startDate));

        const row = document.createElement('div'); row.className='gantt-row';
        const label = document.createElement('div'); label.className='gantt-label';
        const teamName = getTeamNameFromKey(key);
        label.textContent = teamName;
        row.appendChild(label);

        const canvas = document.createElement('div'); canvas.className='gantt-canvas';
        canvas.style.width = `calc(${totalDays} * var(--day-width))`;

        // Track vertical positions for overlapping tasks
        const occupiedTracks = new Array(totalDays).fill(0); // Each element stores the next available track level for that day

        // bars for each task, colored by team color
        tasks.forEach(t=>{
          const s = parseDateDMY(t.startDate), e = parseDateDMY(t.endDate);
          if(!s || !e) return;
          const left = diffDays(minDate, s); // Start day index from minDate
          const dur = diffDays(s,e)+1; // Duration in days

          let assignedTrack = 0;
          // Find the highest occupied track among all days this bar spans
          for (let dayIdx = left; dayIdx < left + dur; dayIdx++) {
              if (dayIdx >= 0 && dayIdx < totalDays) { // Ensure dayIdx is within bounds
                  if (occupiedTracks[dayIdx] > assignedTrack) {
                      assignedTrack = occupiedTracks[dayIdx];
                  }
              }
          }

          const bar = document.createElement('div'); bar.className='gantt-bar';
          bar.style.left = `calc(${left} * var(--day-width))`;
          bar.style.width = `calc(${dur} * var(--day-width))`;
          bar.style.background = getTeamColorFromKey(key);
          bar.style.top = `calc(6px + ${assignedTrack * 16}px)`; // Dynamic top based on assigned track, 16px to allow for overlap
          // Adjust min-height of canvas and row to accommodate stacked bars
          canvas.style.minHeight = `calc(40px + ${assignedTrack * 16}px + 6px)`; // 40px initial + stack + bottom padding
          row.style.minHeight = `calc(44px + ${assignedTrack * 16}px + 6px)`; // 44px initial header/row height + stack + bottom padding

          const initials = (t.areaName||'').split(/\s+/).map(w=>w[0]).join('').toUpperCase() || 'A';
          bar.textContent = initials;
          bar.title = `${teamName} • ${t.areaName}\n${t.startDate} - ${t.endDate}` + (t.notes? `\n${t.notes}`:'');
          canvas.appendChild(bar);

          // Mark days as occupied up to this track level
          for (let dayIdx = left; dayIdx < left + dur; dayIdx++) {
              if (dayIdx >= 0 && dayIdx < totalDays) { // Ensure dayIdx is within bounds
                  occupiedTracks[dayIdx] = assignedTrack + 1;
              }
          }
        });

        row.appendChild(canvas);
        gantt.appendChild(row);
      });

      ganttPlanner.appendChild(gantt);
    }

    function getTeamNameFromKey(key){
      if(key.startsWith('other:')) return key.replace('other:','');
      const t = teams.find(x=>x.id===key);
      return t ? t.name : key;
    }
    function getTeamColorFromKey(key){
      if(key.startsWith('other:')) return teams.find(x=>x.id==='other')?.color || '#777';
      const t = teams.find(x=>x.id===key);
      return t ? t.color : '#777';
    }

    // Events
    btnNewProject.onclick = ()=>{
      showCustomPrompt('New project name?').then(name => {
          if(name && name.trim()){ // Ensure name is not empty or just whitespace
              const p = { id:generateUUID(), name:name.trim(), areas:[] };
              projects.push(p); currentProjectId = p.id; saveAll(); renderProjectSelect(); renderAreas(); renderPlannerGantt();
          } else if (name !== null) { // If prompt was cancelled, name is null. If user entered empty string, show alert.
              showCustomAlert('Project name cannot be empty.');
          }
      });
    };
    btnDeleteProject.onclick = ()=>{
      showCustomConfirm('Delete current project?').then(confirmed => {
        if(confirmed){
          projects = projects.filter(p=>p.id!==currentProjectId);
          if(projects.length===0){
            projects.push({ id:generateUUID(), name:'Default Project', areas:[] });
          }
          currentProjectId = projects[0].id; saveAll(); renderProjectSelect(); renderAreas(); renderPlannerGantt();
        }
      });
    };
    projectSelect.onchange = (e)=>{ currentProjectId = e.target.value; renderAreas(); renderPlannerGantt(); };
    btnAddArea.onclick = ()=>{
      const p = projects.find(x=>x.id===currentProjectId); if(!p) return;
      showCustomPrompt('Area name?').then(nm => {
          if(nm && nm.trim()){ // Ensure name is not empty or just whitespace
              p.areas.push({ id:generateUUID(), name:nm.trim(), tasks:[] }); saveAll(); renderAreas(); renderPlannerGantt();
          } else if (nm !== null) { // If prompt was cancelled, nm is null. If user entered empty string, show alert.
              showCustomAlert('Area name cannot be empty.');
          }
      });
    };
    btnDownload.onclick = ()=> downloadPageAsImage('Planner.png');
    btnGanttView.onclick = ()=>{ document.getElementById('legend-container').classList.add('hidden'); btnLegendView.classList.remove('active'); btnGanttView.classList.add('active'); document.getElementById('areas-container').style.display='block'; document.getElementById('btn-add-area').style.display='inline-block'; document.getElementById('gantt-planner').style.display='block'; };
    btnLegendView.onclick = ()=>{ document.getElementById('legend-container').classList.remove('hidden'); btnGanttView.classList.remove('active'); btnLegendView.classList.add('active'); document.getElementById('areas-container').style.display='none'; document.getElementById('btn-add-area').style.display='none'; document.getElementById('gantt-planner').style.display='none'; };

    btnAddTeam.onclick = ()=>{
      showCustomPrompt('New team name?').then(nm => {
          if(nm && nm.trim()){
              const id = nm.toLowerCase().replace(/\s+/g,'-');
              if(teams.some(t=>t.id===id)){
                  showCustomAlert('Team ID already exists. Please choose a different name.');
                  return;
              }
              const color = randomColor();
              teams.push({id, name:nm.trim(), color}); saveAll(); renderLegend(); renderAreas(); renderPlannerGantt();
          } else if (nm !== null) {
              showCustomAlert('Team name cannot be empty.');
          }
      });
    };

    function randomColor(){
      const letters='0123456789ABCDEF'; let c='#'; for(let i=0;i<6;i++){ c+=letters[Math.floor(Math.random()*16)]; } return c;
    }

    // initial render
    renderProjectSelect(); renderAreas(); renderLegend(); renderPlannerGantt();
  }

  // ===== Dashboard =====
  function initDashboard(){
    const container = document.getElementById('dashboard-container');
    const btnDownload = document.getElementById('btn-download-dashboard');

    if(!container) return;

    btnDownload.onclick = ()=> downloadPageAsImage('Dashboard.png');

    // collect tasks across all projects for gypsum & paint only
    const collected = {}; // teamKey -> [ task ]
    projects.forEach(p=>{
      p.areas?.forEach(a=>{
        a.tasks?.forEach(t=>{
          const nameNorm = (t.team==='other' && t.teamNameCustom) ? t.teamNameCustom.toLowerCase() : (t.team||'').toLowerCase();
          const isGypsum = nameNorm.includes('gypsum');
          const isPaint = nameNorm.includes('paint');
          if(!(isGypsum || isPaint)) return;
          const key = isGypsum ? `gypsum:${nameNorm}` : `paint:${nameNorm}`;
          if(!collected[key]) collected[key] = [];
          collected[key].push({...t, areaName:a.name, projectName:p.name, projectId:p.id});
        });
      });
    });

    const projectPalette = {};
    const palette = ['#1abc9c','#3498db','#9b59b6','#f39c12','#e74c3c','#27ae60','#16a085','#8e44ad','#c0392b','#2c3e50'];
    projects.forEach((p,i)=> projectPalette[p.id] = palette[i%palette.length]);

    const keys = Object.keys(collected);
    if(keys.length===0){
      const empty = document.createElement('p'); empty.textContent='No gypsum or paint tasks found.'; container.appendChild(empty); return;
    }

    keys.forEach(k=>{
      const tasks = collected[k];
      // compute window
      const dates = [];
      tasks.forEach(t=>{ const s=parseDateDMY(t.startDate), e=parseDateDMY(t.endDate); if(s) dates.push(s); if(e) dates.push(e); });
      // Ensure there are valid dates to calculate min/max
      if (dates.length === 0) { return; }

      const min = new Date(Math.min.apply(null, dates));
      const max = new Date(Math.max.apply(null, dates));
      // Ensure min and max dates are valid after calculation
      if (isNaN(min.getTime()) || isNaN(max.getTime())) { return; }

      const totalDays = diffDays(min, max) + 1;

      const section = document.createElement('section'); section.className='team-calendar';
      const h2 = document.createElement('h2'); h2.textContent = prettyTeamKey(k); section.appendChild(h2);

      const timeline = document.createElement('div'); timeline.className='timeline';

      // Month Header for Dashboard
      const monthHeader = document.createElement('div'); monthHeader.className='timeline-month-header';
      let tempDate = new Date(min.getFullYear(), min.getMonth(), 1);
      let daysRendered = 0;

      while (daysRendered < totalDays) {
          const startOfCurrentMonth = new Date(tempDate.getFullYear(), tempDate.getMonth(), 1);
          const startOfNextMonth = new Date(tempDate.getFullYear(), tempDate.getMonth() + 1, 1);

          const effectiveMonthStart = new Date(Math.max(startOfCurrentMonth.getTime(), min.getTime()));
          const effectiveMonthEnd = new Date(Math.min(max.getTime(), startOfNextMonth.getTime() - 1));

          let daysInCurrentMonthSegment = 0;
          if (effectiveMonthStart <= effectiveMonthEnd) {
              daysInCurrentMonthSegment = diffDays(effectiveMonthStart, effectiveMonthEnd) + 1;
          }

          if (daysInCurrentMonthSegment > 0) {
              const monthCell = document.createElement('div');
              monthCell.className = 'month-cell';
              monthCell.textContent = tempDate.toLocaleString('default', { month: 'short', year: 'numeric' });
              monthCell.style.width = `calc(${daysInCurrentMonthSegment} * var(--day-width))`;
              monthHeader.appendChild(monthCell);
              daysRendered += daysInCurrentMonthSegment;
          }
          tempDate = startOfNextMonth;
      }
      timeline.appendChild(monthHeader);

      // Daily Header for Dashboard
      const header = document.createElement('div'); header.className='timeline-header';
      for(let i=0;i<totalDays;i++){
        const d = new Date(min); d.setDate(d.getDate()+i);
        const cell = document.createElement('div'); cell.className='gcell'; cell.textContent = d.getDate(); cell.title = d.toDateString();
        header.appendChild(cell);
      }
      timeline.appendChild(header);

      const row = document.createElement('div'); row.className='timeline-row';
      row.style.width = `calc(${totalDays} * var(--day-width))`;

      // Track vertical positions for overlapping tasks
      const occupiedTracks = new Array(totalDays).fill(0); // Each element stores the next available track level for that day

      // Sort tasks by start date to ensure consistent stacking order
      tasks.sort((a, b) => parseDateDMY(a.startDate) - parseDateDMY(b.startDate));

      tasks.forEach(t=>{
        const s=parseDateDMY(t.startDate), e=parseDateDMY(t.endDate); if(!s||!e) return;
        const left = diffDays(min, s);
        const dur = diffDays(s,e)+1;

        let assignedTrack = 0;
        // Find the highest occupied track among all days this bar spans
        for (let dayIdx = left; dayIdx < left + dur; dayIdx++) {
            if (dayIdx >= 0 && dayIdx < totalDays) { // Ensure dayIdx is within bounds
                if (occupiedTracks[dayIdx] > assignedTrack) {
                    assignedTrack = occupiedTracks[dayIdx];
                }
            }
        }

        const bar = document.createElement('div'); bar.className='timeline-bar';
        bar.style.left = `calc(${left} * var(--day-width))`;
        bar.style.width = `calc(${dur} * var(--day-width))`;
        bar.style.background = projectPalette[t.projectId] || '#666';
        bar.style.top = `calc(6px + ${assignedTrack * 16}px)`; // Dynamic top based on assigned track
        // Adjust min-height of row to accommodate stacked bars
        row.style.minHeight = `calc(40px + ${assignedTrack * 16}px + 6px)`; // 40px initial + stack + bottom padding
        timeline.style.minHeight = `calc(${timeline.clientHeight}px + ${assignedTrack * 16}px + 6px)`; // Ensure overall timeline container grows

        const initials = (t.areaName||'').split(/\s+/).map(w=>w[0]).join('').toUpperCase() || 'A';
        bar.textContent = initials;
        bar.title = `${t.projectName} • ${t.areaName}\n${t.startDate} - ${t.endDate}`;
        row.appendChild(bar);

        // Mark days as occupied up to this track level
        for (let dayIdx = left; dayIdx < left + dur; dayIdx++) {
            if (dayIdx >= 0 && dayIdx < totalDays) { // Ensure dayIdx is within bounds
                occupiedTracks[dayIdx] = assignedTrack + 1;
            }
        }
      });

      timeline.appendChild(row);
      section.appendChild(timeline);
      container.appendChild(section);
    });
  }

  function prettyTeamKey(k){
    // k like "gypsum:gypsum team a" or "paint:paint team"
    const name = k.split(':')[1] || k;
    return name.split(/[-_]/).map(s=>s.charAt(0).toUpperCase()+s.slice(1)).join(' ');
  }

})();