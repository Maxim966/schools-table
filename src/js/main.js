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

		console.log(url);

		try {
			const data = await fetchWithCache(url, 30000);
			console.log(data);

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

	window.SchoolApp = {
		changePageSize,
		selectedDate,
		tempSelectedDate,
	};
})();
