/* Révisions Prog Système : moteur « C simulé ».
   headers.js : déclarations (prototypes) des fonctions de la bibliothèque standard,
   telles qu'elles apparaissent dans les fichiers d'en-tête (/usr/include/…). */
(function (G) {
'use strict';
const CC = G.CC;

const H = {
  'stdio.h': [
    'extern FILE *stdin;', 'extern FILE *stdout;', 'extern FILE *stderr;',
    'int printf(const char *format, ...);',
    'int fprintf(FILE *stream, const char *format, ...);',
    'int sprintf(char *str, const char *format, ...);',
    'int snprintf(char *str, size_t size, const char *format, ...);',
    'int scanf(const char *format, ...);',
    'int fscanf(FILE *stream, const char *format, ...);',
    'int sscanf(const char *str, const char *format, ...);',
    'int puts(const char *s);',
    'int putchar(int c);',
    'int fputs(const char *s, FILE *stream);',
    'int fputc(int c, FILE *stream);',
    'int putc(int c, FILE *stream);',
    'int getchar(void);',
    'int getc(FILE *stream);',
    'int fgetc(FILE *stream);',
    'int ungetc(int c, FILE *stream);',
    'char *fgets(char *s, int size, FILE *stream);',
    'int fflush(FILE *stream);',
    'void perror(const char *s);',
    'FILE *fopen(const char *pathname, const char *mode);',
    'int fclose(FILE *stream);',
    'int feof(FILE *stream);',
    'int ferror(FILE *stream);',
    'void clearerr(FILE *stream);',
    'void rewind(FILE *stream);',
    'int fseek(FILE *stream, long offset, int whence);',
    'long ftell(FILE *stream);',
    'size_t fread(void *ptr, size_t size, size_t nmemb, FILE *stream);',
    'size_t fwrite(const void *ptr, size_t size, size_t nmemb, FILE *stream);',
    'int remove(const char *pathname);',
    'int rename(const char *oldpath, const char *newpath);',
    'ssize_t getline(char **lineptr, size_t *n, FILE *stream);'
  ],
  'stdlib.h': [
    'void *malloc(size_t size);',
    'void *calloc(size_t nmemb, size_t size);',
    'void *realloc(void *ptr, size_t size);',
    'void free(void *ptr);',
    '_Noreturn void exit(int status);',
    '_Noreturn void abort(void);',
    'int abs(int j);', 'long labs(long j);', 'long long llabs(long long j);',
    'int atoi(const char *nptr);', 'long atol(const char *nptr);', 'long long atoll(const char *nptr);',
    'double atof(const char *nptr);',
    'long strtol(const char *nptr, char **endptr, int base);',
    'unsigned long strtoul(const char *nptr, char **endptr, int base);',
    'long long strtoll(const char *nptr, char **endptr, int base);',
    'double strtod(const char *nptr, char **endptr);',
    'float strtof(const char *nptr, char **endptr);',
    'int rand(void);', 'void srand(unsigned int seed);',
    'void qsort(void *base, size_t nmemb, size_t size, int (*compar)(const void *, const void *));',
    'void *bsearch(const void *key, const void *base, size_t nmemb, size_t size, int (*compar)(const void *, const void *));',
    'char *getenv(const char *name);',
    'int system(const char *command);',
    'int atexit(void (*function)(void));'
  ],
  'string.h': [
    'size_t strlen(const char *s);',
    'size_t strnlen(const char *s, size_t maxlen);',
    'char *strcpy(char *dest, const char *src);',
    'char *strncpy(char *dest, const char *src, size_t n);',
    'char *strcat(char *dest, const char *src);',
    'char *strncat(char *dest, const char *src, size_t n);',
    'int strcmp(const char *s1, const char *s2);',
    'int strncmp(const char *s1, const char *s2, size_t n);',
    'int strcasecmp(const char *s1, const char *s2);',
    'int strncasecmp(const char *s1, const char *s2, size_t n);',
    'char *strchr(const char *s, int c);',
    'char *strrchr(const char *s, int c);',
    'char *strstr(const char *haystack, const char *needle);',
    'char *strdup(const char *s);',
    'char *strndup(const char *s, size_t n);',
    'size_t strspn(const char *s, const char *accept);',
    'size_t strcspn(const char *s, const char *reject);',
    'char *strpbrk(const char *s, const char *accept);',
    'char *strtok(char *str, const char *delim);',
    'void *memcpy(void *dest, const void *src, size_t n);',
    'void *memmove(void *dest, const void *src, size_t n);',
    'void *memset(void *s, int c, size_t n);',
    'int memcmp(const void *s1, const void *s2, size_t n);',
    'void *memchr(const void *s, int c, size_t n);',
    'char *strerror(int errnum);'
  ],
  'strings.h': ['int strcasecmp(const char *s1, const char *s2);', 'int strncasecmp(const char *s1, const char *s2, size_t n);'],
  'ctype.h': ['isalpha', 'isdigit', 'isalnum', 'isspace', 'isupper', 'islower', 'isxdigit', 'isprint', 'ispunct', 'iscntrl', 'isgraph', 'isblank', 'toupper', 'tolower']
    .map((f) => `int ${f}(int c);`),
  'math.h': [
    ...['sqrt', 'fabs', 'floor', 'ceil', 'round', 'trunc', 'sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'exp', 'exp2', 'log', 'log10', 'log2', 'cbrt', 'sinh', 'cosh', 'tanh', 'rint', 'nearbyint']
      .map((f) => `double ${f}(double x);`),
    ...['sqrtf', 'fabsf', 'floorf', 'ceilf', 'roundf', 'truncf', 'sinf', 'cosf', 'expf', 'logf'].map((f) => `float ${f}(float x);`),
    'double pow(double x, double y);', 'float powf(float x, float y);',
    'double fmod(double x, double y);', 'double atan2(double y, double x);', 'double hypot(double x, double y);',
    'double fmin(double x, double y);', 'double fmax(double x, double y);', 'double fdim(double x, double y);',
    'long lround(double x);', 'long lrint(double x);', 'double ldexp(double x, int exp);', 'double frexp(double x, int *exp);',
    'double modf(double x, double *iptr);',
    'int isnan(double x);', 'int isinf(double x);', 'int isfinite(double x);'
  ],
  'time.h': ['time_t time(time_t *tloc);', 'clock_t clock(void);', 'double difftime(time_t time1, time_t time0);'],
  'unistd.h': ['unsigned int sleep(unsigned int seconds);', 'int usleep(unsigned int usec);', 'int getpid(void);'],
  'assert.h': ['_Noreturn void __builtin_assert_fail(const char *assertion, const char *file, int line, const char *function);'],
  'errno.h': ['int *__builtin_errno(void);']
};
CC.HEADER_DECLS = {};
for (const [h, list] of Object.entries(H)) CC.HEADER_DECLS[h] = list.join('\n');

// index : nom de fonction → en-tête
const NOT_BUILTIN = new Set(['getline', 'strcasecmp', 'strncasecmp', 'getenv', 'system', 'atexit', 'sleep', 'usleep', 'getpid', 'time', 'clock', 'difftime', 'rand', 'srand', 'atoi', 'atol', 'atof', 'strtol', 'strtoul', 'strtod', 'qsort', 'bsearch', 'perror', 'fopen', 'fclose', 'feof', 'ferror', 'rewind', 'fseek', 'ftell', 'remove', 'rename', 'getchar', 'getc', 'fgetc', 'ungetc', 'fgets', 'fflush', 'clearerr', 'strtok', 'strerror', 'isnan', 'isinf', 'isfinite']);
const LIB_INDEX = {};
for (const [h, list] of Object.entries(H)) {
  if (h === 'strings.h') continue;
  for (const d of list) {
    const m = /([A-Za-z_][A-Za-z0-9_]*)\s*\(/.exec(d.replace(/\(\*\w+\)/g, ''));
    if (m && !d.startsWith('extern')) LIB_INDEX[m[1]] = { header: h, builtin: !NOT_BUILTIN.has(m[1]) };
  }
}
CC.LIB_INDEX = LIB_INDEX;
// fonctions de <math.h> qui demandent -lm à l'édition de liens (sauf constantes calculées par gcc)
CC.NEEDS_LM = new Set(Object.keys(LIB_INDEX).filter((f) => LIB_INDEX[f].header === 'math.h' && !['fabs', 'fabsf', 'isnan', 'isinf', 'isfinite'].includes(f)));

})(typeof globalThis !== 'undefined' ? globalThis : this);
