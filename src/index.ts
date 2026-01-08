import {
  useRoute,
  useRouter,
  type LocationQuery,
  type LocationQueryValue,
} from 'vue-router';
import { ref, watch, type Ref } from 'vue';

// 用于批量更新URL参数的缓存
let pendingQueryUpdate: LocationQuery | null = null;
let updateTimer: ReturnType<typeof setTimeout> | null = null;

function scheduleQueryUpdate(router: any, query: LocationQuery) {
  // 合并待更新的查询参数
  pendingQueryUpdate = { ...pendingQueryUpdate, ...query };

  // 清除之前的定时器
  if (updateTimer) {
    clearTimeout(updateTimer);
  }
  // 设置新的定时器，延迟执行更新
  updateTimer = setTimeout(() => {
    if (pendingQueryUpdate) {
      router.replace({ query: pendingQueryUpdate });
      pendingQueryUpdate = null;
      updateTimer = null;
    }
  }, 0); // 使用 setTimeout 0 将更新推迟到下一个事件循环
}

export function useURLSearch<T>(
  key: string,
  reactiveFn: () => T | undefined,
  parse: (val: T) => LocationQueryValue | LocationQueryValue[]
) {
  const router = useRouter();
  const route = useRoute();

  watch(
    reactiveFn,
    () => {
      const newValue = reactiveFn();
      if (route.query[key] === newValue) return;

      const query = { ...route.query };
      if (newValue === undefined || newValue === null) {
        delete query[key];
      } else {
        query[key] = parse(newValue);
      }

      // 使用批量更新而不是立即更新
      scheduleQueryUpdate(router, query);
    },
    { immediate: true }
  );
}

export function useURLSearchParam(
  paramName: string,
  defaultValue: LocationQueryValue | undefined
) {
  const route = useRoute();
  const router = useRouter();
  const urlSearchParams = new URLSearchParams(window.location.search);
  const paramValue = ref<LocationQueryValue | undefined>(
    (urlSearchParams.get(paramName) as LocationQueryValue | undefined) ??
      defaultValue
  );

  watch(
    paramValue,
    (newValue: LocationQueryValue | undefined) => {
      if (route.query[paramName] === newValue) return;
      const query = { ...route.query };
      if (newValue === undefined || newValue === null) {
        delete query[paramName];
      } else {
        query[paramName] = newValue;
      }

      // 使用批量更新而不是立即更新
      scheduleQueryUpdate(router, query);
    },
    { immediate: true }
  );

  return paramValue;
}

export function useURLSearchParams<
  T extends Record<
    string,
    | LocationQueryValue
    | LocationQueryValue[]
    | number
    | number[]
    | boolean
    | undefined
  >,
>(
  object: T,
  options?: {
    readFromURLQuery?: (value: any) => any;
    setURLQuery?: (
      value: T[keyof T]
    ) => LocationQueryValue | LocationQueryValue[];
  }
): Ref<T> {
  const route = useRoute();
  const router = useRouter();
  let { setURLQuery, readFromURLQuery } = options ?? {};
  const urlSearchParams = new URLSearchParams(window.location.search);
  if (!readFromURLQuery) {
    readFromURLQuery = (value): any => {
      if (value instanceof Array) {
        return value.map(
          (item) => item?.toString() ?? ''
        ) as LocationQueryValue[];
      }
      return (value?.toString() ?? '') as LocationQueryValue;
    };
  }
  if (!setURLQuery) {
    setURLQuery = (
      value
    ): LocationQueryValue | LocationQueryValue[] => {
      if (value instanceof Array) {
        return value.map(
          (item) => item?.toString() ?? ''
        ) as LocationQueryValue[];
      }
      return (value?.toString() ?? '') as LocationQueryValue;
    };
  }

  // 初始化数据
  const initialData: any = { ...object };
  // 获取所有可能的 key (从默认对象和 URL 参数中)
  const keys = new Set([
    ...Object.keys(object),
    ...Array.from(urlSearchParams.keys()),
  ]);

  keys.forEach((key) => {
    const values = urlSearchParams.getAll(key);
    if (values.length > 0) {
      // 如果 URL 中有值
      // 判断是否应该作为数组：如果默认值是数组，或者 URL 中有多个值
      const isArray = Array.isArray(object[key]) || values.length > 1;
      const val = isArray ? values : values[0];
      initialData[key] = readFromURLQuery!(val);
    }
  });

  const objRef = ref<T>(initialData);

  watch(
    () => objRef.value,
    (newValue: T) => {
      const query = { ...route.query };
      for (const [key, value] of Object.entries(newValue)) {
        // 如果值为 undefined/null，移除查询参数
        if (value === undefined || value === null) {
          delete query[key];
          continue;
        }
        query[key] = setURLQuery!(value as T[keyof T]);
      }

      // 使用批量更新而不是立即更新
      scheduleQueryUpdate(router, query);
    },
    { immediate: true }
  );
  return objRef;
}
