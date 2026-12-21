"use client";

type Props = React.SelectHTMLAttributes<HTMLSelectElement>;

/** 값이 바뀌면 자신이 속한 <form>을 바로 submit하는 select (시즌 선택 등 "보기" 버튼 없이 바로 조회) */
export function AutoSubmitSelect({ onChange, ...rest }: Props) {
  return (
    <select
      {...rest}
      onChange={(e) => {
        onChange?.(e);
        e.currentTarget.form?.requestSubmit();
      }}
    />
  );
}
