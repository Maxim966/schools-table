(function () {
	'use strict';

	const API_BASE = 'https://schooldb.skillline.ru/api';
	const SCHOOLS_URL = `${API_BASE}/schools`;

	// Кэширование
	const cache = new Map();

	// Переменные для дат
	let currentDate = new Date();
	let selectedDate = new Date();
	let tempSelectedDate = new Date();

	// Переменные для пагинации
	let currentFilters = {};

	// Элементы календаря
	let modal,
		trigger,
		calendarDays,
		monthYear,
		prevBtn,
		nextBtn,
		cancelBtn,
		saveBtn,
		dateValue;

	async function fetchWithCache(url, ttl = 5 * 60 * 1000) {
		// Проверяем кэш
		const cached = cache.get(url);
		if (cached && Date.now() - cached.timestamp < ttl) {
			return cached.data;
		}

		try {
			const response = await fetch(url);

			if (!response.ok) {
				if (response.status === 429) {
					console.log('Получен 429. Ждем 2 секунды...');
					await new Promise(resolve => setTimeout(resolve, 2000));
					return fetchWithCache(url, ttl);
				}
				throw new Error(`HTTP ${response.status}`);
			}

			const data = await response.json();

			// Сохраняем в кэш
			cache.set(url, {
				data: data.data,
				timestamp: Date.now(),
			});

			return data.data;
		} catch (error) {
			console.error('Ошибка запроса:', error);
			throw error;
		}
	}

	async function fetchRegions() {
		try {
			return await fetchWithCache(`${API_BASE}/regions`);
		} catch (error) {
			console.error('Ошибка загрузки регионов:', error);
			return [];
		}
	}

	async function fetchFederalDistricts() {
		try {
			return await fetchWithCache(`${API_BASE}/federalDistricts`);
		} catch (error) {
			console.error('Ошибка загрузки федеральных округов:', error);
			return [];
		}
	}

	async function fetchSchools(params = {}) {
		const defaultParams = {
			count: 10,
			page: 1,
			updated_at: new Date().toISOString().split('T')[0],
		};

		// Удаляем пустые параметры
		const cleanParams = {};
		Object.entries(params).forEach(([key, value]) => {
			if (value !== '' && value !== null && value !== undefined) {
				cleanParams[key] = value;
			}
		});

		const queryParams = new URLSearchParams({
			...defaultParams,
			...cleanParams,
		});

		const url = `${SCHOOLS_URL}?${queryParams.toString()}`;

		try {
			const data = await fetchWithCache(url, 30000);

			if (!data) {
				console.warn('Пустой ответ от сервера');
				return { list: [], current_page: 1, total_pages: 1, total_count: 0 };
			}

			return {
				list: data.list || [],
				current_page: data.current_page || 1,
				total_pages: data.total_pages || 1,
				total_count: data.total_count || 0,
			};
		} catch (error) {
			console.error('Ошибка загрузки школ:', error);
			return { list: [], current_page: 1, total_pages: 1, total_count: 0 };
		}
	}

	async function initFilters() {
		try {
			const [regions, federalDistricts] = await Promise.all([
				fetchRegions(),
				fetchFederalDistricts(),
			]);

			const regionSelect = document.getElementById('filter-region');
			const districtSelect = document.getElementById('filter-district');

			// Очищаем и заполняем селекты
			regionSelect.innerHTML = '<option value="">Все регионы</option>';
			districtSelect.innerHTML = '<option value="">Все фед. округи</option>';

			// Заполняем регионы
			if (regions && regions.length > 0) {
				regions.forEach(region => {
					const option = document.createElement('option');
					option.value = region.id;
					option.textContent = region.name;
					regionSelect.appendChild(option);
				});
			}

			// Заполняем федеральные округа
			if (federalDistricts && federalDistricts.length > 0) {
				federalDistricts.forEach(district => {
					const option = document.createElement('option');
					option.value = district.id;
					option.textContent = district.name;
					districtSelect.appendChild(option);
				});
			}

			return { regions, federalDistricts };
		} catch (error) {
			console.error('Ошибка инициализации фильтров:', error);
			return { regions: [], federalDistricts: [] };
		}
	}

	//календарь
	function initDatePicker() {
		modal = document.getElementById('datepicker-modal');
		trigger = document.getElementById('open-datepicker');
		calendarDays = document.getElementById('calendar-days');
		monthYear = document.getElementById('current-month-year');
		prevBtn = document.getElementById('prev-month');
		nextBtn = document.getElementById('next-month');
		cancelBtn = document.getElementById('cancel-date');
		saveBtn = document.getElementById('save-date');
		dateValue = document.getElementById('date-value');

		if (!modal || !trigger) {
			console.error('Не найдены элементы календаря');
			return;
		}

		trigger.addEventListener('click', toggleModal);
		prevBtn.addEventListener('click', showPrevMonth);
		nextBtn.addEventListener('click', showNextMonth);
		cancelBtn.addEventListener('click', cancelSelection);
		saveBtn.addEventListener('click', saveSelection);
		document.addEventListener('click', handleClickOutside);

		dateValue.textContent = formatDateDisplay(selectedDate);
		tempSelectedDate = new Date(selectedDate);
		renderCalendar();
	}

	function toggleModal() {
		const isHidden = modal.style.display === 'none' || !modal.style.display;
		modal.style.display = isHidden ? 'block' : 'none';

		if (isHidden) {
			tempSelectedDate = new Date(selectedDate);
			currentDate = new Date(selectedDate);
			renderCalendar();
		}
	}

	function hideModal() {
		modal.style.display = 'none';
	}

	function showPrevMonth() {
		currentDate.setMonth(currentDate.getMonth() - 1);
		renderCalendar();
	}

	function showNextMonth() {
		currentDate.setMonth(currentDate.getMonth() + 1);
		renderCalendar();
	}

	function getMonthName(date) {
		const months = [
			'Январь',
			'Февраль',
			'Март',
			'Апрель',
			'Май',
			'Июнь',
			'Июль',
			'Август',
			'Сентябрь',
			'Октябрь',
			'Ноябрь',
			'Декабрь',
		];
		return months[date.getMonth()];
	}

	function formatDateDisplay(date) {
		const day = String(date.getDate()).padStart(2, '0');
		const month = String(date.getMonth() + 1).padStart(2, '0');
		const year = date.getFullYear();
		return `${day}.${month}.${year}`;
	}

	function formatDateForAPI(date) {
		const year = date.getFullYear();
		const month = String(date.getMonth() + 1).padStart(2, '0');
		const day = String(date.getDate()).padStart(2, '0');
		return `${year}-${month}-${day}`;
	}

	function renderCalendar() {
		const year = currentDate.getFullYear();
		const month = currentDate.getMonth();

		monthYear.textContent = `${getMonthName(currentDate)} ${year}`;

		const firstDay = new Date(year, month, 1);
		let firstDayOfWeek = firstDay.getDay();
		if (firstDayOfWeek === 0) firstDayOfWeek = 7;

		const startDay = new Date(firstDay);
		startDay.setDate(firstDay.getDate() - (firstDayOfWeek - 1));

		calendarDays.innerHTML = '';

		for (let i = 0; i < 42; i++) {
			const day = new Date(startDay);
			day.setDate(startDay.getDate() + i);
			const dayElement = createDayElement(day, month);
			calendarDays.appendChild(dayElement);
		}
	}

	function createDayElement(day, currentMonth) {
		const dayElement = document.createElement('button');
		dayElement.className = 'date-picker__day';
		dayElement.type = 'button';
		dayElement.textContent = day.getDate();

		if (day.getMonth() !== currentMonth) {
			dayElement.classList.add('date-picker__day--other-month');
		}

		if (isToday(day)) {
			dayElement.classList.add('date-picker__day--today');
		}

		if (isSameDay(day, tempSelectedDate)) {
			dayElement.classList.add('date-picker__day--selected');
		}

		if (day > new Date()) {
			dayElement.classList.add('date-picker__day--disabled');
			dayElement.disabled = true;
		} else {
			dayElement.addEventListener('click', () => handleDayClick(day));
		}

		return dayElement;
	}

	function isToday(date) {
		const today = new Date();
		return date.toDateString() === today.toDateString();
	}

	function isSameDay(date1, date2) {
		return date1.toDateString() === date2.toDateString();
	}

	function handleDayClick(date) {
		tempSelectedDate = date;
		if (date.getMonth() !== currentDate.getMonth()) {
			currentDate = new Date(date);
		}
		renderCalendar();
	}

	function cancelSelection() {
		hideModal();
	}

	function saveSelection() {
		selectedDate = new Date(tempSelectedDate);
		dateValue.textContent = formatDateDisplay(selectedDate);
		hideModal();
		loadSchoolsForDate(selectedDate);
	}

	function handleClickOutside(event) {
		if (!modal) return;

		const modalStyle = window.getComputedStyle(modal);
		if (modalStyle.display !== 'block') return;

		const target = event.target;
		const isClickInsideModal = modal.contains(target);
		const isClickOnTrigger = trigger && trigger.contains(target);
		const isClickDay = target.closest('.date-picker__day') !== null;

		if (isClickInsideModal || isClickOnTrigger || isClickDay) {
			return;
		}
		cancelSelection();
	}

	async function loadSchoolsForDate(date) {
		showLoading();

		try {
			const pageSizeSelect = document.querySelector('.page__size-select');
			const pageSize = pageSizeSelect ? parseInt(pageSizeSelect.value) : 10;

			const params = {
				updated_at: formatDateForAPI(date),
				page: 1,
				count: pageSize,
			};

			const regionSelect = document.getElementById('filter-region');
			const districtSelect = document.getElementById('filter-district');

			if (regionSelect && regionSelect.value) {
				params.region_id = regionSelect.value;
			}

			if (districtSelect && districtSelect.value) {
				params.federal_district_id = districtSelect.value;
			}

			const schoolsData = await fetchSchools(params);

			currentFilters = params;
			updateTable(schoolsData.list);
			updateSchoolCount(schoolsData.total_count);
		} catch (error) {
			console.error('Ошибка загрузки школ:', error);
			showError('Ошибка при загрузке данных');
		} finally {
			hideLoading();
		}
	}

	function updateTable(schools) {
		const tbody = document.querySelector('.table-data tbody');
		if (!tbody) {
			console.error('Не найден tbody в таблице');
			return;
		}

		tbody.innerHTML = '';

		if (!schools || schools.length === 0) {
			const tr = document.createElement('tr');
			tr.innerHTML = `
				<td colspan="5" style="padding: 40px;">
					Нет данных для отображения
				</td>
			`;
			tbody.appendChild(tr);
			return;
		}

		schools.forEach((school, index) => {
			const tr = document.createElement('tr');
			tr.innerHTML = `
			<td>
				<input type="checkbox" class="table__select-check" data-uuid="${school.uuid || index}" id="select-${index}">
				<span class="table__region">${school.edu_org?.region?.name || 'Не указан'}</span>
			</td>
			<td>
				<span class="table__district">${school.edu_org?.federal_district?.name || 'Не указан'}</span>
			</td>
			<td>
				<span class="table__name">${school.edu_org?.short_name || school.edu_org?.full_name || 'Не указано'}</span>
			</td>
			<td>
				<span class="table__address">${school.edu_org?.contact_info?.post_address || 'Не указан'}</span>
			</td>
			<td>
				<span class="table__education">${getEducationLevel(school)}</span>
			</td>
		`;
			tbody.appendChild(tr);
		});
	}

	function getEducationLevel(school) {
		if (
			!school.educational_programs ||
			school.educational_programs.length === 0
		) {
			return 'Не указано';
		}

		const levels = school.educational_programs
			.map(p => p.edu_level?.name)
			.filter(name => name && name.trim() !== '');

		const uniqueLevels = [...new Set(levels)];
		return uniqueLevels.join(', ') || 'Не указано';
	}

	function updateSchoolCount(totalCount) {
		const pageSizeSelect = document.querySelector('.page__size-select');
		const pageSize = pageSizeSelect ? parseInt(pageSizeSelect.value) : 10;

		const start = 1;
		const end = Math.min(pageSize, totalCount);

		const pageInfo = document.querySelector('.page__info');
		if (pageInfo) {
			pageInfo.textContent = `${start}-${end} из ${totalCount}`;
		}
	}

	async function changePageSize(newSize) {
		showLoading();

		try {
			currentFilters.count = newSize;
			currentFilters.page = 1;

			const schoolsData = await fetchSchools(currentFilters);
			updateTable(schoolsData.list);
			updateSchoolCount(schoolsData.total_count);
		} catch (error) {
			console.error('Ошибка при изменении размера страницы:', error);
			showError('Ошибка при изменении размера страницы');
		} finally {
			hideLoading();
		}
	}

	function setupPaginationHandlers() {
		const pageSizeSelect = document.querySelector('.page__size-select');
		if (pageSizeSelect) {
			const newSelect = pageSizeSelect.cloneNode(true);
			pageSizeSelect.parentNode.replaceChild(newSelect, pageSizeSelect);

			newSelect.addEventListener('change', e => {
				changePageSize(parseInt(e.target.value));
			});
		}
	}

	function setupFilterHandlers() {
		const regionSelect = document.getElementById('filter-region');
		const districtSelect = document.getElementById('filter-district');

		if (regionSelect) {
			regionSelect.addEventListener('change', () => {
				console.log('Изменен регион:', regionSelect.value);
				loadSchoolsForDate(selectedDate);
			});
		}

		if (districtSelect) {
			districtSelect.addEventListener('change', () => {
				console.log('Изменен округ:', districtSelect.value);
				loadSchoolsForDate(selectedDate);
			});
		}

		const searchInput = document.getElementById('header-search');
		if (searchInput) {
			let searchTimeout;
			searchInput.addEventListener('input', () => {
				clearTimeout(searchTimeout);
				searchTimeout = setTimeout(() => {
					performSearch(searchInput.value);
				}, 500);
			});
		}

		const downloadBtn = document.querySelector('.header__button-download');
		if (downloadBtn) {
			downloadBtn.addEventListener('click', () => {
				console.log('в будущем');
			});
		}

		const clearSearchBtn = document.querySelector('.header__clear-btn');
		if (clearSearchBtn) {
			clearSearchBtn.addEventListener('click', () => {
				const searchInput = document.getElementById('header-search');
				if (searchInput) {
					searchInput.value = '';
					performSearch('');
				}
			});
		}
	}

	function performSearch(searchTerm) {
		const rows = document.querySelectorAll('.table-data tbody tr');
		if (!rows || rows.length === 0) return;

		if (!searchTerm.trim()) {
			rows.forEach(row => {
				row.style.display = '';
			});
			return;
		}

		const term = searchTerm.toLowerCase();
		rows.forEach(row => {
			const text = row.textContent.toLowerCase();
			row.style.display = text.includes(term) ? '' : 'none';
		});
	}

	function showLoading() {
		let loader = document.getElementById('loading-indicator');
		if (!loader) {
			loader = document.createElement('div');
			loader.id = 'loading-indicator';
			loader.style.cssText = `
				position: fixed;
				top: 0;
				left: 0;
				width: 100%;
				height: 100%;
				background: rgba(255, 255, 255, 0.8);
				display: flex;
				justify-content: center;
				align-items: center;
				z-index: 10000;
				font-size: 18px;
				color: #333;
			`;
			loader.textContent = 'Загрузка...';
			document.body.appendChild(loader);
		}
		loader.style.display = 'flex';
	}

	function hideLoading() {
		const loader = document.getElementById('loading-indicator');
		if (loader) {
			loader.style.display = 'none';
		}
	}

	function showError(message) {
		let errorDiv = document.getElementById('error-message');

		if (!errorDiv) {
			errorDiv = document.createElement('div');
			errorDiv.id = 'error-message';
			errorDiv.style.cssText = `
				position: fixed;
				top: 20px;
				right: 20px;
				background: #dc3545;
				color: white;
				padding: 15px 20px;
				border-radius: 5px;
				box-shadow: 0 2px 10px rgba(0,0,0,0.1);
				z-index: 1000;
				display: none;
			`;
			document.body.appendChild(errorDiv);
		}

		errorDiv.textContent = message;
		errorDiv.style.display = 'block';

		setTimeout(() => {
			errorDiv.style.display = 'none';
		}, 5000);
	}

	async function initApp() {
		try {
			await initFilters();
			initDatePicker();
			setupFilterHandlers();
			await loadSchoolsForDate(selectedDate);
			setupPaginationHandlers();
		} catch (error) {
			console.error('Ошибка инициализации:', error);
			showError('Ошибка инициализации приложения');
		}
	}

	window.SchoolApp = {
		initApp,
		loadSchoolsForDate,
		changePageSize,
		selectedDate,
		tempSelectedDate,
		formatDateDisplay,
	};

	document.addEventListener('DOMContentLoaded', initApp);
})();
