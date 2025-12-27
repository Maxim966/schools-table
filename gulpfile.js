import browserSync from 'browser-sync';
import { deleteAsync } from 'del';
import gulp from 'gulp';
import autoprefixer from 'gulp-autoprefixer';
import cheerio from 'gulp-cheerio';
import cleanCSS from 'gulp-clean-css';
import concat from 'gulp-concat';
import rename from 'gulp-rename';
import sourcemaps from 'gulp-sourcemaps';
import svgMin from 'gulp-svgmin';
import svgStore from 'gulp-svgstore';
import uglify from 'gulp-uglify';
const { src, dest, watch, series, parallel } = gulp;

import gulpSass from 'gulp-sass';
import * as sass from 'sass';
const sassCompiler = gulpSass(sass);
const bs = browserSync.create();

const paths = {
	src: {
		html: 'src/*.html',
		scss: 'src/scss/**/*.scss',
		js: 'src/js/**/*.js',
		images: 'src/images/**/*.{jpg,jpeg,png,gif,webp}',
		svg: 'src/svg/**/*.svg',
		svgIcons: 'src/svg/icons/*.svg',
		fonts: 'src/resources/fonts/**/*.{woff2,woff}',
	},
	dest: {
		base: 'dist',
		css: 'dist/css',
		js: 'dist/js',
		images: 'dist/images',
		svg: 'dist/svg',
		fonts: 'dist/fonts',
	},
};

function checkFiles(path) {
	return src(path, { allowEmpty: true });
}

export const clean = () => {
	return deleteAsync(['dist/*', '!dist/.gitkeep']);
};

export const html = () => {
	return checkFiles(paths.src.html)
		.pipe(dest(paths.dest.base))
		.pipe(bs.stream());
};

export const styles = () => {
	return checkFiles(paths.src.scss)
		.pipe(sourcemaps.init())
		.pipe(sassCompiler().on('error', sassCompiler.logError))
		.pipe(
			autoprefixer({
				overrideBrowserslist: ['last 2 versions'],
				cascade: false,
			}),
		)
		.pipe(
			cleanCSS({
				level: 2,
			}),
		)
		.pipe(sourcemaps.write('.'))
		.pipe(dest(paths.dest.css))
		.pipe(bs.stream());
};

export const scripts = () => {
	return checkFiles(paths.src.js)
		.pipe(sourcemaps.init())
		.pipe(concat('app.min.js'))
		.pipe(uglify())
		.pipe(sourcemaps.write('.'))
		.pipe(dest(paths.dest.js))
		.pipe(bs.stream());
};

export const svg = () => {
	return checkFiles(paths.src.svg)
		.pipe(
			svgMin({
				plugins: [
					{ removeViewBox: false },
					{ removeDimensions: true },
					{ cleanupIDs: true },
				],
			}),
		)
		.pipe(dest(paths.dest.svg))
		.pipe(bs.stream());
};

export const svgSprite = () => {
	return checkFiles(paths.src.svgIcons)
		.pipe(
			svgMin({
				plugins: [{ removeViewBox: false }, { removeDimensions: true }],
			}),
		)
		.pipe(
			cheerio({
				run: function ($) {
					$('[fill]').removeAttr('fill');
					$('[stroke]').removeAttr('stroke');
					$('[style]').removeAttr('style');
				},
				parserOptions: { xmlMode: true },
			}),
		)
		.pipe(svgStore({ inlineSvg: false }))
		.pipe(rename('sprite.svg'))
		.pipe(dest(paths.dest.svg))
		.pipe(bs.stream());
};

export const images = () => {
	return checkFiles(paths.src.images)
		.pipe(dest(paths.dest.images))
		.pipe(bs.stream());
};

export const fonts = () => {
	return src(paths.src.fonts, {
		encoding: false,
		allowEmpty: true,
	}).pipe(dest(paths.dest.fonts));
};

export const serve = () => {
	bs.init({
		server: {
			baseDir: paths.dest.base,
		},
		port: 3000,
		open: true,
		notify: false,
	});

	watch(paths.src.html, html);
	watch(paths.src.scss, styles);
	watch(paths.src.js, scripts);
	watch(paths.src.images, images);
	watch(paths.src.svg, parallel(svg, svgSprite));
	watch(paths.src.fonts, fonts);
};

const svgTasks = parallel(svg, svgSprite);
const buildTasks = parallel(html, styles, scripts, images, svgTasks, fonts);

export const build = series(clean, buildTasks);
export const dev = series(build, serve);

export default dev;
